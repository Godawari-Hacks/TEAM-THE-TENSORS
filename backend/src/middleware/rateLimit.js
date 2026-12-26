import { env } from '../config/env.js';

const buckets = new Map();

export function createRateLimiter({ windowMs = env.rateLimitWindowMs, max = env.rateLimitMax } = {}) {
  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = buckets.get(key);

    if (!entry || now - entry.windowStart >= windowMs) {
      buckets.set(key, { windowStart: now, count: 1 });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfterSec = Math.ceil((windowMs - (now - entry.windowStart)) / 1000);
      res.set('Retry-After', String(Math.max(1, retryAfterSec)));
      return res.status(429).json({
        error: 'Too many requests. Please try again later.',
        retryAfterSeconds: Math.max(1, retryAfterSec),
      });
    }

    next();
  };
}
