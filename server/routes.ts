import type { Express } from "express";
import express from "express";
import { createServer, type Server } from "http";
import path from "path";
import fs from "fs";
import multer from "multer";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { seedDatabase } from "./seed";
import { z } from "zod";
import { sendDonationReceiptEmail, buildEmailHtml } from "./email";
import { apiRateLimiter, uploadRateLimiter } from "./rate-limit";
import { csrfProtection, csrfTokenEndpoint } from "./csrf";
import { createCommentSchema, createEventSchema, createDonationSchema, createMessageSchema, createPostSchema, adminUpdateOrgSchema, adminParentOrgSchema, updateUserSchema, updateOrgSchema, givingSettingsSchema, adminRoleSchema, adminStatusSchema, adminTierSchema, joinRequestActionSchema, createSupportTicketSchema, updateSupportTicketSchema, updateEmailTemplateSchema, validateBody } from "./validation";
import { randomBytes } from "crypto";
import { sendJoinRequestNotification, sendJoinRequestDecision } from "./email";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";

const avatarDir = path.join(process.cwd(), "uploads", "avatars");
const logoDir = path.join(process.cwd(), "uploads", "logos");
const postImagesDir = path.join(process.cwd(), "uploads", "posts");
const resumeDir = path.join(process.cwd(), "uploads", "resumes");
fs.mkdirSync(avatarDir, { recursive: true });
fs.mkdirSync(logoDir, { recursive: true });
fs.mkdirSync(postImagesDir, { recursive: true });
fs.mkdirSync(resumeDir, { recursive: true });

const imageFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  cb(null, allowed.includes(file.mimetype));
};

const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, avatarDir),
    filename: (req, _file, cb) => {
      const ext = path.extname(_file.originalname) || ".jpg";
      cb(null, `${req.user!.id}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: imageFilter,
});

const logoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, logoDir),
    filename: (req, _file, cb) => {
      const ext = path.extname(_file.originalname) || ".jpg";
      cb(null, `${req.user!.organizationId}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: imageFilter,
});

const postImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, postImagesDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname) || ".jpg";
      cb(null, `${uniqueSuffix}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: imageFilter,
});

const resumeFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowed = ["application/pdf"];
  cb(null, allowed.includes(file.mimetype));
};

const resumeUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, resumeDir),
    filename: (req, _file, cb) => {
      const ext = ".pdf";
      cb(null, `${req.user!.id}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: resumeFilter,
});

function requireAuth(req: any, res: any, next: any) {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
  next();
}

const TIER_LEVELS: Record<string, number> = { basic: 0, professional: 1, enterprise: 2 };

function requireTier(minTier: string) {
  return async (req: any, res: any, next: any) => {
    if (!req.user) return res.status(401).json({ message: "Not authenticated" });
    if (req.user.role === "super_admin") return next();
    const org = await storage.getOrganization(req.user.organizationId);
    if (!org) return res.status(404).json({ message: "Organization not found" });
    const orgLevel = TIER_LEVELS[org.tier] ?? 0;
    const requiredLevel = TIER_LEVELS[minTier] ?? 0;
    if (orgLevel < requiredLevel) {
      const tierName = minTier.charAt(0).toUpperCase() + minTier.slice(1);
      return res.status(403).json({ message: `This feature requires a ${tierName} plan`, requiredTier: minTier, currentTier: org.tier });
    }
    next();
  };
}


export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use("/api", apiRateLimiter);

  app.get("/api/csrf-token", csrfTokenEndpoint);
  app.use("/api", csrfProtection);

  setupAuth(app);
  await seedDatabase();
  app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

  app.post("/api/users/avatar", requireAuth, uploadRateLimiter, avatarUpload.single("avatar"), async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ message: "No valid image file provided. Accepted formats: JPEG, PNG, WebP, GIF (max 5MB)" });
    }
    const oldUser = await storage.getUser(req.user!.id);
    if (oldUser?.avatar) {
      const oldPath = path.join(process.cwd(), oldUser.avatar.replace(/^\//, ""));
      fs.unlink(oldPath, () => {});
    }
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    await storage.updateUser(req.user!.id, { avatar: avatarUrl });
    res.json({ avatar: avatarUrl });
  });

  app.post("/api/users/resume", requireAuth, uploadRateLimiter, resumeUpload.single("resume"), async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ message: "Please upload a PDF file" });
    }
    const oldUser = await storage.getUser(req.user!.id);
    if (oldUser?.resume) {
      const oldPath = path.join(process.cwd(), oldUser.resume.replace(/^\//, ""));
      fs.unlink(oldPath, () => {});
    }
    const resumeUrl = `/uploads/resumes/${req.file.filename}`;
    await storage.updateUser(req.user!.id, { resume: resumeUrl });
    res.json({ resume: resumeUrl });
  });

  app.delete("/api/users/resume", requireAuth, async (req, res) => {
    const user = await storage.getUser(req.user!.id);
    if (user?.resume) {
      const filePath = path.join(process.cwd(), user.resume.replace(/^\//, ""));
      fs.unlink(filePath, () => {});
      await storage.updateUser(req.user!.id, { resume: null });
    }
    res.json({ message: "Resume removed" });
  });

  app.patch("/api/organizations/:id", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.role !== "admin" && user.role !== "super_admin") {
      return res.status(403).json({ message: "Only organization admins can update organization settings" });
    }
    if (user.organizationId !== req.params.id) {
      return res.status(403).json({ message: "You can only update your own organization" });
    }
    const validation = validateBody(updateOrgSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const allowed = { ...validation.data };
    if (allowed.primaryColor || allowed.secondaryColor || allowed.useStockColors !== undefined) {
      const org = await storage.getOrganization(req.params.id);
      if (!org) return res.status(404).json({ message: "Organization not found" });
      const tierOrder = ["basic", "professional", "enterprise"];
      if (tierOrder.indexOf(org.tier) < tierOrder.indexOf("professional")) {
        return res.status(403).json({ message: "Branding customization requires Professional tier or above" });
      }
    }
    if (Object.keys(allowed).length === 0) return res.status(400).json({ message: "No valid fields to update" });
    const org = await storage.updateOrganization(req.params.id, allowed);
    if (!org) return res.status(404).json({ message: "Organization not found" });
    res.json(org);
  });

  app.patch("/api/organizations/:id/giving-settings", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.status !== "alumni") {
      return res.status(403).json({ message: "Only alumni can update giving settings" });
    }
    if (user.organizationId !== req.params.id) {
      return res.status(403).json({ message: "You can only update your own organization" });
    }
    const validation = validateBody(givingSettingsSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const allowed = validation.data;
    if (Object.keys(allowed).length === 0) {
      return res.status(400).json({ message: "No valid fields to update" });
    }
    const org = await storage.updateOrganization(req.params.id, allowed);
    if (!org) return res.status(404).json({ message: "Organization not found" });
    res.json(org);
  });

  app.post("/api/organizations/:id/logo", requireAuth, uploadRateLimiter, requireTier("professional"), logoUpload.single("logo"), async (req, res) => {
    const user = req.user!;
    if (user.role !== "admin" && user.role !== "super_admin") {
      return res.status(403).json({ message: "Only organization admins can update the logo" });
    }
    if (user.organizationId !== req.params.id) {
      return res.status(403).json({ message: "You can only update your own organization" });
    }
    if (!req.file) {
      return res.status(400).json({ message: "No valid image file provided" });
    }
    const org = await storage.getOrganization(req.params.id);
    if (org?.logo) {
      const oldPath = path.join(process.cwd(), org.logo.replace(/^\//, ""));
      fs.unlink(oldPath, () => {});
    }
    const logoUrl = `/uploads/logos/${req.file.filename}`;
    const updated = await storage.updateOrganization(req.params.id, { logo: logoUrl });
    res.json(updated);
  });

  app.get("/api/organizations/invite/:inviteCode", async (req, res) => {
    const org = await storage.getOrganizationByInviteCode(req.params.inviteCode);
    if (!org) return res.status(404).json({ message: "Invalid invite link" });
    res.json({ id: org.id, name: org.name, description: org.description, logo: org.logo });
  });

  app.post("/api/organizations/join", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.organizationId) {
      return res.status(400).json({ message: "You are already a member of an organization" });
    }
    const { inviteCode } = req.body;
    if (!inviteCode || typeof inviteCode !== "string") {
      return res.status(400).json({ message: "Invite code is required" });
    }
    const org = await storage.getOrganizationByInviteCode(inviteCode.trim());
    if (!org) return res.status(404).json({ message: "Invalid invite code" });

    const existing = await storage.getJoinRequestByUserAndOrg(user.id, org.id);
    if (existing) {
      if (existing.status === "pending") {
        return res.status(400).json({ message: "You already have a pending request for this organization" });
      }
      if (existing.status === "approved") {
        return res.status(400).json({ message: "You have already been approved for this organization" });
      }
    }

    await storage.createJoinRequest({
      userId: user.id,
      organizationId: org.id,
      status: "pending",
    });

    const orgMembers = await storage.getUsersByOrganization(org.id);
    const admins = orgMembers.filter(m => m.role === "admin" || m.role === "super_admin");
    for (const admin of admins) {
      sendJoinRequestNotification(admin, user, org).catch(() => {});
    }

    res.status(201).json({ message: "Join request submitted", orgName: org.name });
  });

  app.get("/api/my-join-requests", requireAuth, async (req, res) => {
    const user = req.user!;
    const requests = await storage.getJoinRequestsByUser(user.id);
    const enriched = await Promise.all(requests.map(async (r) => {
      const org = await storage.getOrganization(r.organizationId);
      return {
        ...r,
        organizationName: org?.name || "Unknown",
        organizationLogo: org?.logo || null,
      };
    }));
    res.json(enriched);
  });

  app.post("/api/organizations/:id/regenerate-invite", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.role !== "admin" && user.role !== "super_admin") {
      return res.status(403).json({ message: "Only admins can regenerate invite links" });
    }
    if (user.organizationId !== req.params.id && user.role !== "super_admin") {
      return res.status(403).json({ message: "You can only manage your own organization" });
    }
    const newCode = randomBytes(8).toString("hex");
    const org = await storage.updateOrganization(req.params.id, { inviteCode: newCode });
    if (!org) return res.status(404).json({ message: "Organization not found" });
    res.json({ inviteCode: org.inviteCode });
  });

  app.get("/api/organizations/:id/requests", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.role !== "admin" && user.role !== "super_admin") {
      return res.status(403).json({ message: "Only admins can view join requests" });
    }
    if (user.organizationId !== req.params.id && user.role !== "super_admin") {
      return res.status(403).json({ message: "You can only view requests for your own organization" });
    }
    const requests = await storage.getJoinRequestsByOrganization(req.params.id);
    const enriched = await Promise.all(requests.map(async (r) => {
      const requestUser = await storage.getUser(r.userId);
      return {
        ...r,
        user: requestUser ? { id: requestUser.id, firstName: requestUser.firstName, lastName: requestUser.lastName, email: requestUser.email, username: requestUser.username, avatar: requestUser.avatar, status: requestUser.status } : null,
      };
    }));
    res.json(enriched);
  });

  app.patch("/api/organizations/requests/:id", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.role !== "admin" && user.role !== "super_admin") {
      return res.status(403).json({ message: "Only admins can review join requests" });
    }
    const validation = validateBody(joinRequestActionSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const { action } = validation.data;

    const request = await storage.getJoinRequest(req.params.id);
    if (!request) return res.status(404).json({ message: "Join request not found" });
    if (request.status !== "pending") return res.status(400).json({ message: "This request has already been reviewed" });

    if (user.organizationId !== request.organizationId && user.role !== "super_admin") {
      return res.status(403).json({ message: "You can only review requests for your own organization" });
    }

    const updated = await storage.updateJoinRequest(request.id, {
      status: action,
      reviewedAt: new Date(),
      reviewedBy: user.id,
    });

    if (action === "approved") {
      await storage.updateUser(request.userId, { organizationId: request.organizationId });
    }

    const requestUser = await storage.getUser(request.userId);
    const org = await storage.getOrganization(request.organizationId);
    if (requestUser && org) {
      sendJoinRequestDecision(requestUser, org, action).catch(() => {});
    }

    res.json(updated);
  });

  app.get("/api/organizations", async (_req, res) => {
    const orgs = await storage.getAllOrganizations();
    res.json(orgs);
  });

  app.get("/api/organizations/:id", async (req, res) => {
    const org = await storage.getOrganization(req.params.id);
    if (!org) return res.status(404).json({ message: "Organization not found" });
    res.json(org);
  });

  app.get("/api/organizations/:orgId/members", async (req, res) => {
    const members = await storage.getUsersByOrganization(req.params.orgId);
    const safeMembers = members.map(({ password, ...m }) => m);
    res.json(safeMembers);
  });

  app.get("/api/users/:id", async (req, res) => {
    const user = await storage.getUser(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    const { password, ...safeUser } = user;
    res.json(safeUser);
  });

  app.patch("/api/users/:id", requireAuth, async (req, res) => {
    if (req.user!.id !== req.params.id) return res.status(403).json({ message: "Forbidden" });
    const validation = validateBody(updateUserSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const allowedData = validation.data;
    if (Object.keys(allowedData).length === 0) return res.status(400).json({ message: "No valid fields to update" });
    const updated = await storage.updateUser(req.params.id, allowedData);
    if (!updated) return res.status(404).json({ message: "User not found" });
    const { password, ...safeUser } = updated;
    res.json(safeUser);
  });

  app.post("/api/users/:id/upgrade-alumni", requireAuth, async (req, res) => {
    if (req.user!.id !== req.params.id) {
      return res.status(403).json({ message: "You can only upgrade your own account" });
    }
    if (req.user!.status === "alumni") {
      return res.status(400).json({ message: "You are already an alumni professional" });
    }
    const updated = await storage.updateUser(req.params.id, { status: "alumni" });
    if (!updated) return res.status(404).json({ message: "User not found" });
    const { password, ...safeUser } = updated;
    res.json(safeUser);
  });

  app.get("/api/organizations/:orgId/posts", async (req, res) => {
    const postsData = await storage.getPostsByOrganization(req.params.orgId);
    res.json(postsData);
  });

  app.post("/api/posts/images", requireAuth, uploadRateLimiter, postImageUpload.array("images", 4), async (req, res) => {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) return res.status(400).json({ message: "No images uploaded" });
    const urls = files.map(f => `/uploads/posts/${f.filename}`);
    res.json({ urls });
  });

  app.post("/api/posts", requireAuth, async (req, res) => {
    const validation = validateBody(createPostSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const { content, topic, organizationId, images } = validation.data;

    let validatedImages: string[] | null = null;
    if (images && images.length > 0) {
      const validPrefix = "/uploads/posts/";
      const allValid = images.every((url: string) => url.startsWith(validPrefix) && !url.includes(".."));
      if (!allValid) return res.status(400).json({ message: "Invalid image URLs" });
      validatedImages = images;
    }
    const post = await storage.createPost({
      content,
      topic,
      organizationId,
      authorId: req.user!.id,
      images: validatedImages,
    });
    res.status(201).json(post);
  });

  app.post("/api/posts/:id/like", requireAuth, async (req, res) => {
    const post = await storage.toggleLike(req.params.id, req.user!.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    res.json(post);
  });

  app.get("/api/posts/:postId/comments", async (req, res) => {
    const commentsData = await storage.getCommentsByPost(req.params.postId);
    res.json(commentsData);
  });

  app.post("/api/comments", requireAuth, async (req, res) => {
    const validation = validateBody(createCommentSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const { postId, content } = validation.data;

    const comment = await storage.createComment({
      postId,
      content,
      authorId: req.user!.id,
    });
    res.status(201).json(comment);
  });

  app.get("/api/organizations/:orgId/events", requireAuth, requireTier("professional"), async (req, res) => {
    const eventsData = await storage.getEventsByOrganization(req.params.orgId);
    res.json(eventsData);
  });

  app.post("/api/events", requireAuth, requireTier("professional"), async (req, res) => {
    const validation = validateBody(createEventSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const data = validation.data;

    const event = await storage.createEvent({
      ...data,
      hostId: req.user!.id,
    });
    res.status(201).json(event);
  });

  app.post("/api/events/:id/attend", requireAuth, async (req, res) => {
    const event = await storage.toggleAttendee(req.params.id, req.user!.id);
    if (!event) return res.status(404).json({ message: "Event not found" });
    res.json(event);
  });

  app.delete("/api/organizations/:orgId/posts", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.role !== "admin" && user.role !== "super_admin") {
      return res.status(403).json({ message: "Only chapter admins can delete all posts" });
    }
    if (user.role !== "super_admin" && user.organizationId !== req.params.orgId) {
      return res.status(403).json({ message: "You can only manage your own organization" });
    }
    await storage.deleteAllPostsByOrganization(req.params.orgId);
    res.json({ message: "All posts deleted" });
  });

  app.delete("/api/organizations/:orgId/events", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.role !== "admin" && user.role !== "super_admin") {
      return res.status(403).json({ message: "Only chapter admins can delete all events" });
    }
    if (user.role !== "super_admin" && user.organizationId !== req.params.orgId) {
      return res.status(403).json({ message: "You can only manage your own organization" });
    }
    await storage.deleteAllEventsByOrganization(req.params.orgId);
    res.json({ message: "All events deleted" });
  });

  app.get("/api/messages/conversations", requireAuth, async (req, res) => {
    const conversations = await storage.getConversations(req.user!.id);
    const safe = conversations.map(c => ({
      ...c,
      user: (() => { const { password, ...u } = c.user; return u; })(),
    }));
    res.json(safe);
  });

  app.get("/api/messages/:userId", requireAuth, async (req, res) => {
    const msgs = await storage.getMessagesBetweenUsers(req.user!.id, req.params.userId);
    await storage.markMessagesAsRead(req.params.userId, req.user!.id);
    res.json(msgs);
  });

  app.post("/api/messages", requireAuth, async (req, res) => {
    const validation = validateBody(createMessageSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const { receiverId, content } = validation.data;

    const message = await storage.createMessage({
      receiverId,
      content,
      senderId: req.user!.id,
    });
    res.status(201).json(message);
  });

  app.get("/api/organizations/:orgId/donations", requireAuth, requireTier("professional"), async (req, res) => {
    if (req.user!.status !== "alumni") {
      return res.status(403).json({ message: "Only alumni professionals can view donations" });
    }
    const donationsData = await storage.getDonationsByOrganization(req.params.orgId);
    res.json(donationsData);
  });

  app.post("/api/donations", requireAuth, requireTier("professional"), async (req, res) => {
    if (req.user!.status !== "alumni") {
      return res.status(403).json({ message: "Only alumni professionals can make donations" });
    }
    const validation = validateBody(createDonationSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const data = validation.data;

    const org = await storage.getOrganization(data.organizationId);
    if (!org) return res.status(404).json({ message: "Organization not found" });

    if (org.stripeConnectAccountId) {
      try {
        const stripe = await getUncachableStripeClient();

        const account = await stripe.accounts.retrieve(org.stripeConnectAccountId);
        if (!account.charges_enabled) {
          return res.status(400).json({ message: "This organization's payment account is not fully set up. Please contact the organization admin." });
        }

        const amountCents = data.amount;
        const platformFee = Math.round(amountCents * 0.05);

        const session = await stripe.checkout.sessions.create({
          payment_method_types: ['card'],
          line_items: [{
            price_data: {
              currency: 'usd',
              product_data: {
                name: `Donation to ${org.name}`,
                description: data.message || `Supporting ${org.name}`,
              },
              unit_amount: amountCents,
            },
            quantity: 1,
          }],
          mode: 'payment',
          payment_intent_data: {
            application_fee_amount: platformFee,
            transfer_data: {
              destination: org.stripeConnectAccountId,
            },
          },
          metadata: {
            donorId: req.user!.id,
            organizationId: data.organizationId,
            isRecurring: String(data.isRecurring || false),
            message: data.message || '',
          },
          success_url: `${req.protocol}://${req.get('host')}/giving?payment=success&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${req.protocol}://${req.get('host')}/giving?payment=cancelled`,
        });

        return res.json({ checkoutUrl: session.url });
      } catch (error: any) {
        console.error('Stripe checkout error:', error);
        return res.status(500).json({ message: "Failed to create payment session" });
      }
    }

    const donation = await storage.createDonation({
      ...data,
      donorId: req.user!.id,
    });

    if (org) {
      sendDonationReceiptEmail(req.user!, donation, org).catch(() => {});
    }

    res.status(201).json(donation);
  });

  app.post("/api/donations/confirm", requireAuth, async (req, res) => {
    const { sessionId } = req.body;
    if (!sessionId) return res.status(400).json({ message: "Session ID required" });

    try {
      const stripe = await getUncachableStripeClient();
      const session = await stripe.checkout.sessions.retrieve(sessionId);

      if (session.payment_status !== 'paid') {
        return res.status(400).json({ message: "Payment not completed" });
      }

      const metadata = session.metadata || {};
      if (!metadata.organizationId || !metadata.donorId) {
        return res.status(400).json({ message: "Invalid session — missing donation metadata" });
      }

      const metaOrg = await storage.getOrganization(metadata.organizationId);
      if (!metaOrg) {
        return res.status(400).json({ message: "Organization from payment session not found" });
      }

      const existingDonation = await storage.getDonationsByOrganization(metadata.organizationId);
      const alreadyRecorded = existingDonation.find(d => d.stripePaymentIntentId === session.payment_intent);
      if (alreadyRecorded) {
        return res.json(alreadyRecorded);
      }

      const donation = await storage.createDonation({
        donorId: metadata.donorId,
        organizationId: metadata.organizationId,
        amount: session.amount_total || 0,
        isRecurring: metadata.isRecurring === 'true',
        message: metadata.message || null,
        stripePaymentIntentId: session.payment_intent as string,
      });

      const org = await storage.getOrganization(donation.organizationId);
      const donor = await storage.getUser(donation.donorId);
      if (org && donor) {
        sendDonationReceiptEmail(donor, donation, org).catch(() => {});
      }

      res.json(donation);
    } catch (error: any) {
      console.error('Donation confirm error:', error);
      res.status(500).json({ message: "Failed to confirm donation" });
    }
  });

  app.get("/api/stripe/publishable-key", async (_req, res) => {
    try {
      const key = await getStripePublishableKey();
      res.json({ publishableKey: key });
    } catch (error) {
      res.status(500).json({ message: "Stripe not configured" });
    }
  });

  app.post("/api/organizations/:id/stripe-connect/onboard", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.role !== "admin" && user.role !== "super_admin") {
      return res.status(403).json({ message: "Only admins can connect bank accounts" });
    }
    const orgId = req.params.id;
    if (user.organizationId !== orgId && user.role !== "super_admin") {
      return res.status(403).json({ message: "You can only manage your own organization" });
    }

    const org = await storage.getOrganization(orgId);
    if (!org) return res.status(404).json({ message: "Organization not found" });

    try {
      const stripe = await getUncachableStripeClient();

      let accountId = org.stripeConnectAccountId;

      if (!accountId) {
        const account = await stripe.accounts.create({
          type: 'express',
          metadata: { organizationId: orgId, organizationName: org.name },
          business_profile: {
            name: org.name,
          },
        });
        accountId = account.id;
        await storage.updateOrganization(orgId, { stripeConnectAccountId: accountId });
      }

      const accountLink = await stripe.accountLinks.create({
        account: accountId,
        refresh_url: `${req.protocol}://${req.get('host')}/giving?stripe_connect=refresh`,
        return_url: `${req.protocol}://${req.get('host')}/giving?stripe_connect=complete`,
        type: 'account_onboarding',
      });

      res.json({ url: accountLink.url });
    } catch (error: any) {
      console.error('Stripe Connect onboard error:', error);
      res.status(500).json({ message: "Failed to start Stripe Connect onboarding" });
    }
  });

  app.get("/api/organizations/:id/stripe-connect/status", requireAuth, async (req, res) => {
    const orgId = req.params.id;
    const org = await storage.getOrganization(orgId);
    if (!org) return res.status(404).json({ message: "Organization not found" });

    if (!org.stripeConnectAccountId) {
      return res.json({ connected: false, chargesEnabled: false, payoutsEnabled: false });
    }

    try {
      const stripe = await getUncachableStripeClient();
      const account = await stripe.accounts.retrieve(org.stripeConnectAccountId);

      res.json({
        connected: true,
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        accountId: account.id,
      });
    } catch (error: any) {
      console.error('Stripe Connect status error:', error);
      res.json({ connected: false, chargesEnabled: false, payoutsEnabled: false });
    }
  });

  app.post("/api/organizations/:id/stripe-connect/dashboard", requireAuth, async (req, res) => {
    const user = req.user!;
    if (user.role !== "admin" && user.role !== "super_admin") {
      return res.status(403).json({ message: "Only admins can access the Stripe dashboard" });
    }

    const orgId = req.params.id;
    const org = await storage.getOrganization(orgId);
    if (!org?.stripeConnectAccountId) {
      return res.status(400).json({ message: "No Stripe account connected" });
    }

    try {
      const stripe = await getUncachableStripeClient();
      const loginLink = await stripe.accounts.createLoginLink(org.stripeConnectAccountId);
      res.json({ url: loginLink.url });
    } catch (error: any) {
      console.error('Stripe dashboard link error:', error);
      res.status(500).json({ message: "Failed to create dashboard link" });
    }
  });

  const requireSuperAdmin = (req: any, res: any, next: any) => {
    if (!req.user || req.user.role !== "super_admin") {
      return res.status(403).json({ message: "Super admin access required" });
    }
    next();
  };

  app.get("/api/admin/analytics", requireAuth, requireSuperAdmin, async (_req, res) => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [allUsers, allOrgs, allPosts, allDonations, allEvents, activityLogs] = await Promise.all([
      storage.getAllUsers(),
      storage.getAllOrganizations(),
      storage.getAllPosts(),
      storage.getAllDonations(),
      storage.getAllEvents(),
      storage.getActivityLogsSince(thirtyDaysAgo),
    ]);

    const totalRevenue = allDonations.reduce((sum, d) => sum + d.amount, 0);
    const recurringDonations = allDonations.filter(d => d.isRecurring).length;
    const alumniCount = allUsers.filter(u => u.status === "alumni").length;
    const studentCount = allUsers.filter(u => u.status === "student").length;

    const loginLogs = activityLogs.filter(l => l.activityType === "login");
    const uniqueLoggedInUsers30d = new Set(loginLogs.map(l => l.userId)).size;
    const uniqueLoggedInUsers7d = new Set(loginLogs.filter(l => l.createdAt >= sevenDaysAgo).map(l => l.userId)).size;
    const uniqueLoggedInUsersToday = new Set(loginLogs.filter(l => l.createdAt >= todayStart).map(l => l.userId)).size;

    const dailyLogins: { date: string; count: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = d.toISOString().split("T")[0];
      const count = loginLogs.filter(l => l.createdAt.toISOString().split("T")[0] === dateStr).length;
      dailyLogins.push({ date: dateStr, count });
    }

    const locationCounts: Record<string, number> = {};
    allUsers.forEach(u => {
      if (u.location) {
        locationCounts[u.location] = (locationCounts[u.location] || 0) + 1;
      }
    });
    const usersByLocation = Object.entries(locationCounts)
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count);

    const monthlyDonations: { month: string; count: number; total: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const monthDonations = allDonations.filter(don => {
        const donDate = new Date(don.createdAt);
        return donDate.getFullYear() === d.getFullYear() && donDate.getMonth() === d.getMonth();
      });
      monthlyDonations.push({
        month: monthStr,
        count: monthDonations.length,
        total: monthDonations.reduce((s, don) => s + don.amount, 0),
      });
    }

    const avgDonationAmount = allDonations.length > 0
      ? Math.round(totalRevenue / allDonations.length)
      : 0;

    const orgStats = allOrgs.map(org => {
      const orgUsers = allUsers.filter(u => u.organizationId === org.id);
      const orgPosts = allPosts.filter(p => p.organizationId === org.id);
      const orgDonations = allDonations.filter(d => d.organizationId === org.id);
      const orgEvents = allEvents.filter(e => e.organizationId === org.id);
      const orgRevenue = orgDonations.reduce((sum, d) => sum + d.amount, 0);

      const recentPosts = orgPosts.filter(p => p.createdAt >= thirtyDaysAgo).length;
      const recentEvents = orgEvents.filter(e => e.createdAt >= thirtyDaysAgo).length;
      const recentDonations = orgDonations.filter(d => d.createdAt >= thirtyDaysAgo).length;
      const recentActivityCount = recentPosts + recentEvents + recentDonations;

      const orgUserIds = new Set(orgUsers.map(u => u.id));
      const orgLogins30d = loginLogs.filter(l => orgUserIds.has(l.userId)).length;

      const orgLocationCounts: Record<string, number> = {};
      orgUsers.forEach(u => {
        if (u.location) {
          orgLocationCounts[u.location] = (orgLocationCounts[u.location] || 0) + 1;
        }
      });
      const orgLocations = Object.entries(orgLocationCounts)
        .map(([location, count]) => ({ location, count }))
        .sort((a, b) => b.count - a.count);

      return {
        id: org.id,
        name: org.name,
        slug: org.slug,
        address: org.address,
        tier: org.tier,
        isActive: org.isActive,
        logo: org.logo,
        memberCount: orgUsers.length,
        alumniCount: orgUsers.filter(u => u.status === "alumni").length,
        studentCount: orgUsers.filter(u => u.status === "student").length,
        postCount: orgPosts.length,
        eventCount: orgEvents.length,
        donationCount: orgDonations.length,
        totalRevenue: orgRevenue,
        recentActivityCount,
        loginsLast30d: orgLogins30d,
        avgDonation: orgDonations.length > 0 ? Math.round(orgRevenue / orgDonations.length) : 0,
        locations: orgLocations,
      };
    });

    res.json({
      totals: {
        users: allUsers.length,
        organizations: allOrgs.length,
        posts: allPosts.length,
        donations: allDonations.length,
        events: allEvents.length,
        totalRevenue,
        recurringDonations,
        alumniCount,
        studentCount,
      },
      activityStats: {
        totalLogins30d: loginLogs.length,
        avgLoginsPerUser30d: uniqueLoggedInUsers30d > 0 ? +(loginLogs.length / uniqueLoggedInUsers30d).toFixed(1) : 0,
        activeUsersToday: uniqueLoggedInUsersToday,
        activeUsers7d: uniqueLoggedInUsers7d,
        activeUsers30d: uniqueLoggedInUsers30d,
        dailyLogins,
      },
      locationStats: {
        usersByLocation,
      },
      donationStats: {
        monthlyDonations,
        avgDonationAmount,
      },
      orgStats,
    });
  });

  app.get("/api/admin/users", requireAuth, requireSuperAdmin, async (_req, res) => {
    const allUsers = await storage.getAllUsers();
    const safeUsers = allUsers.map(({ password, ...u }) => u);
    res.json(safeUsers);
  });

  app.get("/api/admin/organizations", requireAuth, requireSuperAdmin, async (_req, res) => {
    const allOrgs = await storage.getAllOrganizations();
    res.json(allOrgs);
  });

  app.patch("/api/admin/users/:id/role", requireAuth, requireSuperAdmin, async (req, res) => {
    const validation = validateBody(adminRoleSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const { role } = validation.data;
    const targetUser = await storage.getUser(req.params.id);
    if (!targetUser) return res.status(404).json({ message: "User not found" });
    if (targetUser.role === "super_admin" && role !== "super_admin") {
      const allUsers = await storage.getAllUsers();
      const superAdminCount = allUsers.filter(u => u.role === "super_admin").length;
      if (superAdminCount <= 1) {
        return res.status(400).json({ message: "Cannot remove the last super admin" });
      }
    }
    const updated = await storage.updateUser(req.params.id, { role });
    if (!updated) return res.status(404).json({ message: "User not found" });
    const { password: _, ...safeUser } = updated;
    res.json(safeUser);
  });

  app.patch("/api/admin/users/:id/status", requireAuth, requireSuperAdmin, async (req, res) => {
    const validation = validateBody(adminStatusSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const { status } = validation.data;
    const updated = await storage.updateUser(req.params.id, { status });
    if (!updated) return res.status(404).json({ message: "User not found" });
    const { password: _, ...safeUser } = updated;
    res.json(safeUser);
  });

  app.patch("/api/admin/users/:id/organization", requireAuth, requireSuperAdmin, async (req, res) => {
    const validation = validateBody(adminUpdateOrgSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const { organizationId } = validation.data;
    const updated = await storage.updateUser(req.params.id, { organizationId: organizationId || null });
    if (!updated) return res.status(404).json({ message: "User not found" });
    const { password: _, ...safeUser } = updated;
    res.json(safeUser);
  });

  app.delete("/api/admin/users/:id", requireAuth, requireSuperAdmin, async (req, res) => {
    if (req.params.id === req.user!.id) {
      return res.status(400).json({ message: "Cannot delete your own account" });
    }
    const targetUser = await storage.getUser(req.params.id);
    if (!targetUser) return res.status(404).json({ message: "User not found" });
    if (targetUser.role === "super_admin") {
      const allUsers = await storage.getAllUsers();
      const superAdminCount = allUsers.filter(u => u.role === "super_admin").length;
      if (superAdminCount <= 1) {
        return res.status(400).json({ message: "Cannot delete the last super admin" });
      }
    }
    await storage.deleteUser(req.params.id);
    res.json({ success: true });
  });

  app.patch("/api/admin/organizations/:id/tier", requireAuth, requireSuperAdmin, async (req, res) => {
    const validation = validateBody(adminTierSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const { tier, billingInterval } = validation.data;
    const updateData: Record<string, string> = { tier };
    if (billingInterval) updateData.billingInterval = billingInterval;
    const updated = await storage.updateOrganization(req.params.id, updateData);
    if (!updated) return res.status(404).json({ message: "Organization not found" });
    res.json(updated);
  });

  app.patch("/api/admin/organizations/:id/parent", requireAuth, requireSuperAdmin, async (req, res) => {
    const validation = validateBody(adminParentOrgSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const { parentOrganizationId } = validation.data;
    if (parentOrganizationId) {
      const parentOrg = await storage.getOrganization(parentOrganizationId);
      if (!parentOrg) return res.status(404).json({ message: "Parent organization not found" });
      if (parentOrg.tier !== "enterprise") {
        return res.status(400).json({ message: "Parent organization must be on an Enterprise plan" });
      }
      if (parentOrganizationId === req.params.id) {
        return res.status(400).json({ message: "Organization cannot be its own parent" });
      }
    }
    const updated = await storage.updateOrganization(req.params.id, {
      parentOrganizationId: parentOrganizationId || null,
    });
    if (!updated) return res.status(404).json({ message: "Organization not found" });
    res.json(updated);
  });

  app.get("/api/admin/email-templates", requireAuth, requireSuperAdmin, async (_req, res) => {
    const templates = await storage.getAllEmailTemplates();
    res.json(templates);
  });

  app.patch("/api/admin/email-templates/:id", requireAuth, requireSuperAdmin, async (req, res) => {
    if (!req.params.id || req.params.id.length > 100) {
      return res.status(400).json({ message: "Invalid template ID" });
    }
    const validation = validateBody(updateEmailTemplateSchema, req.body);
    if (!validation.success) return res.status(400).json({ message: validation.error });
    const allowed = validation.data;
    if (Object.keys(allowed).length === 0) return res.status(400).json({ message: "No valid fields to update" });
    const template = await storage.updateEmailTemplate(req.params.id, allowed);
    if (!template) return res.status(404).json({ message: "Email template not found" });
    res.json(template);
  });

  app.post("/api/admin/email-templates/:id/test", requireAuth, requireSuperAdmin, async (req, res) => {
    if (!req.params.id || req.params.id.length > 100) {
      return res.status(400).json({ message: "Invalid template ID" });
    }
    const template = await storage.getEmailTemplate(req.params.id);
    if (!template) return res.status(404).json({ message: "Email template not found" });
    try {
      const { getUncachableResendClient } = await import("./resend");
      const { client, fromEmail } = await getUncachableResendClient();
      const user = req.user!;
      const subject = template.subject
        .replace(/\{\{APP_NAME\}\}/g, "Legacy Connect")
        .replace(/\{\{firstName\}\}/g, user.firstName)
        .replace(/\{\{lastName\}\}/g, user.lastName)
        .replace(/\{\{orgName\}\}/g, "Sample Organization")
        .replace(/\{\{amount\}\}/g, "$100.00")
        .replace(/\{\{requesterName\}\}/g, "Jane Doe")
        .replace(/\{\{requesterEmail\}\}/g, "jane@example.com")
        .replace(/\{\{decision\}\}/g, "approved")
        .replace(/\{\{decisionTitle\}\}/g, "Approved");
      const bodyContent = template.bodyHtml
        .replace(/\{\{APP_NAME\}\}/g, "Legacy Connect")
        .replace(/\{\{firstName\}\}/g, user.firstName)
        .replace(/\{\{lastName\}\}/g, user.lastName)
        .replace(/\{\{orgName\}\}/g, "Sample Organization")
        .replace(/\{\{amount\}\}/g, "$100.00")
        .replace(/\{\{donationDate\}\}/g, new Date().toLocaleDateString())
        .replace(/\{\{donationType\}\}/g, "One-time")
        .replace(/\{\{requesterName\}\}/g, "Jane Doe")
        .replace(/\{\{requesterEmail\}\}/g, "jane@example.com")
        .replace(/\{\{decision\}\}/g, "approved")
        .replace(/\{\{decisionTitle\}\}/g, "Approved")
        .replace(/\{\{decisionBody\}\}/g, "<p>Great news! Your request has been approved.</p>")
        .replace(/\{\{decisionButton\}\}/g, "Go to Your Community")
        .replace(/\{\{decisionColor\}\}/g, "#10B981");
      const buttonText = template.buttonText
        ?.replace(/\{\{decisionButton\}\}/g, "Go to Your Community") || null;
      const buttonColor = (template.buttonColor || "#3B82F6")
        .replace(/\{\{decisionColor\}\}/g, "#10B981");
      const html = buildEmailHtml(template.heading.replace(/\{\{APP_NAME\}\}/g, "Legacy Connect").replace(/\{\{decisionTitle\}\}/g, "Approved"), bodyContent, buttonText, buttonColor, "#");
      await client.emails.send({
        from: fromEmail || "Legacy Connect <noreply@resend.dev>",
        to: user.email,
        subject: `[TEST] ${subject}`,
        html,
      });
      res.json({ message: "Test email sent to " + user.email });
    } catch (error: any) {
      console.error("Failed to send test email:", error);
      res.status(500).json({ message: "Failed to send test email: " + (error.message || "Unknown error") });
    }
  });

  app.get("/api/organizations/:orgId/children", requireAuth, requireTier("enterprise"), async (req, res) => {
    const children = await storage.getChildOrganizations(req.params.orgId);
    res.json(children);
  });

  app.get("/api/organizations/:orgId/rollup/analytics", requireAuth, requireTier("enterprise"), async (req, res) => {
    const children = await storage.getChildOrganizations(req.params.orgId);
    const allOrgIds = [req.params.orgId, ...children.map(c => c.id)];

    const [allUsers, allPosts, allEvents, allDonations] = await Promise.all([
      storage.getAllUsers(),
      storage.getAllPosts(),
      storage.getAllEvents(),
      storage.getAllDonations(),
    ]);

    const parentOrg = await storage.getOrganization(req.params.orgId);
    const orgStats = allOrgIds.map(orgId => {
      const orgUsers = allUsers.filter(u => u.organizationId === orgId);
      const orgPosts = allPosts.filter(p => p.organizationId === orgId);
      const orgEvents = allEvents.filter(e => e.organizationId === orgId);
      const orgDonations = allDonations.filter(d => d.organizationId === orgId);
      const org = orgId === req.params.orgId ? parentOrg : children.find(c => c.id === orgId);
      return {
        organizationId: orgId,
        organizationName: org?.name || "Unknown Chapter",
        memberCount: orgUsers.length,
        postCount: orgPosts.length,
        eventCount: orgEvents.length,
        donationCount: orgDonations.length,
        totalRevenue: orgDonations.reduce((sum, d) => sum + d.amount, 0),
      };
    });

    const totals = orgStats.reduce((acc, s) => ({
      totalMembers: acc.totalMembers + s.memberCount,
      totalPosts: acc.totalPosts + s.postCount,
      totalEvents: acc.totalEvents + s.eventCount,
      totalDonations: acc.totalDonations + s.donationCount,
      totalRevenue: acc.totalRevenue + s.totalRevenue,
    }), { totalMembers: 0, totalPosts: 0, totalEvents: 0, totalDonations: 0, totalRevenue: 0 });

    res.json({ totals, chapters: orgStats });
  });

  app.post("/api/organizations/:orgId/children", requireAuth, requireSuperAdmin, async (req, res) => {
    const parentOrg = await storage.getOrganization(req.params.orgId);
    if (!parentOrg) return res.status(404).json({ message: "Parent organization not found" });
    if (parentOrg.tier !== "enterprise") {
      return res.status(400).json({ message: "Only Enterprise organizations can have child chapters" });
    }
    const { childOrganizationId } = req.body;
    if (!childOrganizationId) return res.status(400).json({ message: "childOrganizationId is required" });
    const childOrg = await storage.getOrganization(childOrganizationId);
    if (!childOrg) return res.status(404).json({ message: "Child organization not found" });
    const updated = await storage.updateOrganization(childOrganizationId, {
      parentOrganizationId: req.params.orgId,
    });
    res.json(updated);
  });

  app.get("/api/users/:id/organizations", requireAuth, async (req, res) => {
    const userOrgs = await storage.getUserOrganizations(req.params.id);
    const orgs = await Promise.all(
      userOrgs.map(async (uo) => {
        const org = await storage.getOrganization(uo.organizationId);
        return { ...uo, organization: org };
      })
    );
    res.json(orgs);
  });

  app.post("/api/users/:id/organizations", requireAuth, requireTier("enterprise"), async (req, res) => {
    const { organizationId, role } = req.body;
    if (!organizationId) return res.status(400).json({ message: "organizationId is required" });
    const targetUser = await storage.getUser(req.params.id);
    if (!targetUser) return res.status(404).json({ message: "User not found" });
    const existing = await storage.getUserOrganizations(req.params.id);
    if (existing.some(uo => uo.organizationId === organizationId)) {
      return res.status(400).json({ message: "User is already a member of this organization" });
    }
    const result = await storage.addUserToOrganization({
      userId: req.params.id,
      organizationId,
      role: role || "contributor",
    });
    res.status(201).json(result);
  });

  app.delete("/api/users/:id/organizations/:orgId", requireAuth, async (req, res) => {
    await storage.removeUserFromOrganization(req.params.id, req.params.orgId);
    res.json({ message: "Removed from organization" });
  });

  app.post("/api/users/switch-chapter", requireAuth, async (req, res) => {
    const { organizationId } = req.body;
    if (!organizationId) return res.status(400).json({ message: "organizationId is required" });
    const user = req.user!;
    if (user.organizationId === organizationId) {
      delete (req.session as any).activeOrganizationId;
      const org = await storage.getOrganization(organizationId);
      return res.json({ activeOrganizationId: organizationId, organization: org });
    }
    const userOrg = await storage.getOrganization(user.organizationId!);
    if (userOrg && userOrg.tier === "enterprise") {
      const children = await storage.getChildOrganizations(user.organizationId!);
      if (children.some(c => c.id === organizationId)) {
        const org = await storage.getOrganization(organizationId);
        if (!org) return res.status(404).json({ message: "Organization not found" });
        (req.session as any).activeOrganizationId = organizationId;
        return res.json({ activeOrganizationId: organizationId, organization: org });
      }
    }
    const userOrgs = await storage.getUserOrganizations(user.id);
    if (userOrgs.some(uo => uo.organizationId === organizationId)) {
      const org = await storage.getOrganization(organizationId);
      if (!org) return res.status(404).json({ message: "Organization not found" });
      (req.session as any).activeOrganizationId = organizationId;
      return res.json({ activeOrganizationId: organizationId, organization: org });
    }
    return res.status(403).json({ message: "You do not have access to this organization" });
  });

  app.get("/api/users/active-chapter", requireAuth, async (req, res) => {
    const activeOrgId = (req.session as any).activeOrganizationId || req.user!.organizationId;
    res.json({ activeOrganizationId: activeOrgId });
  });

  app.post("/api/support-tickets", requireAuth, async (req, res) => {
    try {
      const user = req.user!;
      if (user.role !== "admin" && user.role !== "super_admin") {
        return res.status(403).json({ message: "Only admins can submit support tickets" });
      }
      const validation = validateBody(createSupportTicketSchema, req.body);
      if (!validation.success) return res.status(400).json({ message: validation.error });
      const ticket = await storage.createSupportTicket({
        ...validation.data,
        submitterId: user.id,
        organizationId: user.organizationId,
      });
      res.status(201).json(ticket);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to create support ticket" });
    }
  });

  app.get("/api/support-tickets", requireAuth, async (req, res) => {
    try {
      const user = req.user!;
      if (user.role !== "admin" && user.role !== "super_admin") {
        return res.status(403).json({ message: "Only admins can view support tickets" });
      }
      let tickets;
      if (user.role === "super_admin") {
        tickets = await storage.getAllSupportTickets();
      } else if (user.organizationId) {
        tickets = await storage.getSupportTicketsByOrganization(user.organizationId);
      } else {
        tickets = await storage.getSupportTicketsBySubmitter(user.id);
      }
      const ticketsWithSubmitter = await Promise.all(
        tickets.map(async (ticket) => {
          const submitter = await storage.getUser(ticket.submitterId);
          const org = ticket.organizationId ? await storage.getOrganization(ticket.organizationId) : null;
          return {
            ...ticket,
            submitterName: submitter ? `${submitter.firstName} ${submitter.lastName}` : "Unknown",
            submitterUsername: submitter?.username,
            organizationName: org?.name || null,
          };
        })
      );
      res.json(ticketsWithSubmitter);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch support tickets" });
    }
  });

  app.get("/api/support-tickets/:id", requireAuth, async (req, res) => {
    try {
      const user = req.user!;
      if (user.role !== "admin" && user.role !== "super_admin") {
        return res.status(403).json({ message: "Only admins can view support tickets" });
      }
      const idCheck = z.string().uuid().safeParse(req.params.id);
      if (!idCheck.success) return res.status(400).json({ message: "Invalid ticket ID" });
      const ticket = await storage.getSupportTicket(req.params.id);
      if (!ticket) return res.status(404).json({ message: "Ticket not found" });
      if (user.role !== "super_admin" && ticket.organizationId !== user.organizationId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const submitter = await storage.getUser(ticket.submitterId);
      const org = ticket.organizationId ? await storage.getOrganization(ticket.organizationId) : null;
      res.json({
        ...ticket,
        submitterName: submitter ? `${submitter.firstName} ${submitter.lastName}` : "Unknown",
        submitterUsername: submitter?.username,
        organizationName: org?.name || null,
      });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch support ticket" });
    }
  });

  app.patch("/api/support-tickets/:id", requireAuth, async (req, res) => {
    try {
      const user = req.user!;
      if (user.role !== "super_admin") {
        return res.status(403).json({ message: "Only super admins can update support tickets" });
      }
      const idCheck = z.string().uuid().safeParse(req.params.id);
      if (!idCheck.success) return res.status(400).json({ message: "Invalid ticket ID" });
      const ticket = await storage.getSupportTicket(req.params.id);
      if (!ticket) return res.status(404).json({ message: "Ticket not found" });
      const validation = validateBody(updateSupportTicketSchema, req.body);
      if (!validation.success) return res.status(400).json({ message: validation.error });
      const updateData: any = { ...validation.data };
      if (validation.data.status === "resolved" || validation.data.status === "closed") {
        updateData.resolvedAt = new Date();
      }
      const updated = await storage.updateSupportTicket(req.params.id, updateData);
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update support ticket" });
    }
  });

  return httpServer;
}
