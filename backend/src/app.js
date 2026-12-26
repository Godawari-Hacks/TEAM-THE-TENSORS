import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import analyzeRoutes from './routes/analyze.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || env.allowedOrigins.includes(origin)) {
          return cb(null, true);
        }
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(createRateLimiter());

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'ai-threat-detector-backend',
      database: 'prisma-neon-postgresql',
      footprintEnabled: env.footprintEnabled,
      geminiConfigured: Boolean(env.geminiApiKey),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', analyzeRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
