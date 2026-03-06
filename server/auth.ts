import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import { storage } from "./storage";
import { type Express } from "express";
import { type User as SelectUser } from "@shared/schema";
import { scrypt, randomBytes, timingSafeEqual, createHash } from "crypto";
import { promisify } from "util";
import { sendWelcomeEmail, sendPasswordResetEmail, sendJoinRequestNotification } from "./email";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
import connectPg from "connect-pg-simple";
import { pool } from "./db";
import { authRateLimiter, passwordResetRateLimiter, registrationRateLimiter } from "./rate-limit";
import { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, validateBody } from "./validation";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const buf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(Buffer.from(hashed, "hex"), buf);
}

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

export { hashPassword, comparePasswords };

export function setupAuth(app: Express) {
  const PgStore = connectPg(session);
  const isProduction = process.env.NODE_ENV === "production";

  if (isProduction) {
    app.set("trust proxy", 1);
  }

  if (!process.env.SESSION_SECRET) {
    if (isProduction) {
      throw new Error("SESSION_SECRET environment variable is required in production. Set it to a strong random string (64+ characters).");
    }
    console.warn("WARNING: SESSION_SECRET not set. Using random fallback for development (sessions will not persist across restarts).");
  }

  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    rolling: true,
    store: new PgStore({
      pool,
      createTableIfMissing: true,
    }),
    cookie: {
      maxAge: 2 * 60 * 60 * 1000,
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
    },
  };

  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user) return done(null, false, { message: "Invalid credentials" });
        const isValid = await comparePasswords(password, user.password);
        if (!isValid) return done(null, false, { message: "Invalid credentials" });
        return done(null, user);
      } catch (err) {
        return done(err);
      }
    })
  );

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  app.post("/api/auth/register", registrationRateLimiter, async (req, res, next) => {
    try {
      const validation = validateBody(registerSchema, req.body);
      if (!validation.success) return res.status(400).json({ message: validation.error });
      const { username, password, email, firstName, lastName, inviteCode, status } = validation.data;

      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) return res.status(400).json({ message: "Username already exists" });
      const existingEmail = await storage.getUserByEmail(email);
      if (existingEmail) return res.status(400).json({ message: "Email already exists" });

      const validStatus = status === "alumni" ? "alumni" : "student";

      let targetOrg: any = null;
      if (inviteCode) {
        targetOrg = await storage.getOrganizationByInviteCode(inviteCode);
        if (!targetOrg) return res.status(400).json({ message: "Invalid invite code" });
      }

      const user = await storage.createUser({
        username,
        password: await hashPassword(password),
        email,
        firstName,
        lastName,
        organizationId: null,
        role: "contributor",
        status: validStatus,
        isMentorAvailable: false,
      });

      let pendingRequest = false;
      if (targetOrg) {
        const existing = await storage.getJoinRequestByUserAndOrg(user.id, targetOrg.id);
        if (existing) {
          return res.status(400).json({ message: "You have already requested to join this organization" });
        }
        await storage.createJoinRequest({
          userId: user.id,
          organizationId: targetOrg.id,
          status: "pending",
        });
        pendingRequest = true;

        const orgMembers = await storage.getUsersByOrganization(targetOrg.id);
        const admins = orgMembers.filter(m => m.role === "admin" || m.role === "super_admin");
        for (const admin of admins) {
          sendJoinRequestNotification(admin, user, targetOrg).catch(() => {});
        }
      }

      req.login(user, (err) => {
        if (err) return next(err);
        const { password: _, ...safeUser } = user;
        sendWelcomeEmail(user).catch(() => {});
        return res.status(201).json({ ...safeUser, pendingRequest, pendingOrgName: targetOrg?.name || null });
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/auth/login", authRateLimiter, (req, res, next) => {
    const validation = validateBody(loginSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    passport.authenticate("local", (err: any, user: Express.User | false, info: any) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ message: info?.message || "Invalid credentials" });
      req.login(user, (err) => {
        if (err) return next(err);
        storage.logActivity({ userId: user.id, activityType: "login" }).catch(() => {});
        const { password: _, ...safeUser } = user;
        return res.json(safeUser);
      });
    })(req, res, next);
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) return res.status(500).json({ message: "Logout failed" });
      res.json({ message: "Logged out" });
    });
  });

  app.post("/api/auth/forgot-password", passwordResetRateLimiter, async (req, res) => {
    try {
      const validation = validateBody(forgotPasswordSchema, req.body);
      if (!validation.success) return res.status(400).json({ message: validation.error });
      const { email } = validation.data;

      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.json({ message: "If an account with that email exists, a reset link has been sent." });
      }

      const rawToken = randomBytes(32).toString("hex");
      const hashedToken = hashToken(rawToken);
      const expiry = new Date(Date.now() + 60 * 60 * 1000);
      await storage.setResetToken(email, hashedToken, expiry);
      sendPasswordResetEmail(user, rawToken).catch(() => {});

      return res.json({ message: "If an account with that email exists, a reset link has been sent." });
    } catch (err: any) {
      console.error("Forgot password error:", err);
      return res.status(500).json({ message: "Something went wrong. Please try again." });
    }
  });

  app.post("/api/auth/reset-password", authRateLimiter, async (req, res) => {
    try {
      const validation = validateBody(resetPasswordSchema, req.body);
      if (!validation.success) return res.status(400).json({ message: validation.error });
      const { token, password } = validation.data;

      const hashedToken = hashToken(token);
      const user = await storage.getUserByResetToken(hashedToken);
      if (!user) {
        return res.status(400).json({ message: "Invalid or expired reset link. Please request a new one." });
      }

      const hashedPassword = await hashPassword(password);
      await storage.updateUser(user.id, { password: hashedPassword });
      await storage.clearResetToken(user.id);

      return res.json({ message: "Password has been reset successfully. You can now sign in." });
    } catch (err: any) {
      console.error("Reset password error:", err);
      return res.status(500).json({ message: "Something went wrong. Please try again." });
    }
  });

  app.get("/api/auth/user", (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const { password: _, ...safeUser } = req.user!;
    const activeOrgId = (req.session as any).activeOrganizationId;
    if (activeOrgId) {
      res.json({ ...safeUser, activeOrganizationId: activeOrgId });
    } else {
      res.json(safeUser);
    }
  });
}
