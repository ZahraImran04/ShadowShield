import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';

/**
 * Metadata-only request logger.
 * NEVER logs request bodies, message text, or image data.
 */
export function metadataLoggerMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const startMs = Date.now();
  res.on('finish', () => {
    const latencyMs = Date.now() - startMs;
    console.log(
      JSON.stringify({
        endpoint: req.path,
        method: req.method,
        status: res.statusCode,
        latencyMs,
      })
    );
  });
  next();
}

/**
 * CORS restricted to the application's origin via ALLOWED_ORIGIN (comma-separated).
 * Falls back to APP_URL and local dev origin only when ALLOWED_ORIGIN is unset.
 */
export function buildCorsMiddleware() {
  const rawAllowed = process.env.ALLOWED_ORIGIN?.trim() || '';
  const envOrigins = rawAllowed
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  const fallbackOrigins = [
    process.env.APP_URL?.trim().replace(/\/$/, ''),
    process.env.NODE_ENV !== 'production' ? 'http://localhost:3000' : undefined,
    process.env.NODE_ENV !== 'production' ? 'http://127.0.0.1:3000' : undefined,
  ].filter((v): v is string => Boolean(v));

  const allowList = new Set<string>(envOrigins.length > 0 ? envOrigins : fallbackOrigins);

  return cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server / health probe requests without an Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.trim().replace(/\/$/, '');
      if (allowList.has(normalized)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed by CORS policy.'));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 600,
  });
}

interface RateBucket {
  timestamps: number[];
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

/**
 * In-memory per-IP sliding-window rate limiter (30 requests per minute).
 */
export function createRateLimitMiddleware(
  maxRequests = RATE_LIMIT_MAX_REQUESTS,
  windowMs = RATE_LIMIT_WINDOW_MS
) {
  const buckets = new Map<string, RateBucket>();

  // Periodic cleanup to keep memory bounded
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [ip, bucket] of buckets.entries()) {
      bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
      if (bucket.timestamps.length === 0) {
        buckets.delete(ip);
      }
    }
  }, windowMs);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;

    const bucket = buckets.get(ip) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

    if (bucket.timestamps.length >= maxRequests) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many requests right now. Please pause for a few seconds and try again.',
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(ip, bucket);
    next();
  };
}
