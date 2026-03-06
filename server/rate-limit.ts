import type { Request, Response, NextFunction } from "express";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimitStore {
  entries: Map<string, RateLimitEntry>;
  cleanupInterval: NodeJS.Timeout | null;
}

function createStore(): RateLimitStore {
  const store: RateLimitStore = {
    entries: new Map(),
    cleanupInterval: null,
  };

  store.cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries) {
      if (now > entry.resetAt) {
        store.entries.delete(key);
      }
    }
  }, 60 * 1000);

  return store;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") return forwarded.split(",")[0].trim();
  return req.ip || req.socket.remoteAddress || "unknown";
}

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyFn?: (req: Request) => string;
  message?: string;
}

function createRateLimiter(options: RateLimitOptions) {
  const store = createStore();
  const {
    windowMs,
    maxRequests,
    keyFn = (req) => getClientIp(req),
    message = "Too many requests, please try again later.",
  } = options;

  return (req: Request, res: Response, next: NextFunction) => {
    const key = keyFn(req);
    const now = Date.now();
    let entry = store.entries.get(key);

    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      store.entries.set(key, entry);
    }

    entry.count++;

    const remaining = Math.max(0, maxRequests - entry.count);
    const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000);

    res.setHeader("X-RateLimit-Limit", maxRequests.toString());
    res.setHeader("X-RateLimit-Remaining", remaining.toString());
    res.setHeader("X-RateLimit-Reset", Math.ceil(entry.resetAt / 1000).toString());

    if (entry.count > maxRequests) {
      res.setHeader("Retry-After", retryAfterSeconds.toString());
      return res.status(429).json({ message });
    }

    next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: "Too many authentication attempts. Please try again in 15 minutes.",
});

export const passwordResetRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  message: "Too many password reset requests. Please try again in 15 minutes.",
});

export const registrationRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
  message: "Too many registration attempts. Please try again later.",
});

export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 100,
  keyFn: (req) => {
    const user = (req as any).user;
    if (user) return `user:${user.id}`;
    return `ip:${getClientIp(req)}`;
  },
  message: "Rate limit exceeded. Please slow down and try again.",
});

export const uploadRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  keyFn: (req) => {
    const user = (req as any).user;
    if (user) return `upload:${user.id}`;
    return `upload:${getClientIp(req)}`;
  },
  message: "Too many file uploads. Please try again later.",
});
