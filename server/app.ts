import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  buildCorsMiddleware,
  createRateLimitMiddleware,
  metadataLoggerMiddleware,
} from './middleware/security.js';
import { createApiRouter } from './routes/api.js';

export function createBackendApp() {
  const app = express();

  // Trust reverse proxy headers (Cloud Run / load balancers) so req.ip uses real client IP
  app.set('trust proxy', 1);

  // Restrict CORS via ALLOWED_ORIGIN
  const corsMiddleware = buildCorsMiddleware();

  // Metadata-only logging & 30 req/min IP rate limiter on /api
  app.use('/api', metadataLoggerMiddleware);
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    corsMiddleware(req, res, (err?: unknown) => {
      if (err) {
        res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
        return;
      }
      next();
    });
  });

  // Allow up to ~22 MB raw JSON so 15 MB base64 images reach Zod's explicit 15 MB check cleanly
  app.use('/api', express.json({ limit: '22mb' }));
  app.use('/api', createRateLimitMiddleware(30, 60_000));
  app.use('/api', createApiRouter());

  // Structured error handler for oversized JSON or malformed payloads (never leaks bodies)
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? ((err as { status: number }).status)
        : 400;
    if (status === 413) {
      res.status(413).json({ error: 'Uploaded payload exceeds the maximum allowed size.' });
      return;
    }
    res.status(status >= 400 ? status : 500).json({
      error: 'Request could not be processed.',
    });
  });

  return app;
}
