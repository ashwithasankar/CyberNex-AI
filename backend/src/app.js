
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import healthRoutes from './modules/health/health.routes.js';
import investigationRoutes, { uploadErrorHandler } from './modules/investigation/investigation.routes.js';

const app = express();

app.use(helmet());

// Allow local development and deployed Vercel frontend
const allowedOrigins = [
  ...env.FRONTEND_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
  'https://cyber-nex-ai-git-main-ashwiashwitha197-1938s-projects.vercel.app',
];

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS'));
  },
}));

app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
}));

app.use('/api/health', healthRoutes);
app.use('/api/investigations', investigationRoutes);
app.use(uploadErrorHandler);

app.use((_request, response) => {
  response.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Route not found' },
  });
});

app.use((error, _request, response, _next) => {
  if (error?.type === 'entity.parse.failed') {
    return response.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must contain valid JSON.',
      },
    });
  }

  const configError = error?.code === 'AI_NOT_CONFIGURED';
  const invalid = error?.code === 'AI_INVALID_RESPONSE';
  const status = configError ? 503 : invalid ? 502 : 502;

  return response.status(status).json({
    success: false,
    error: {
      code: error?.code ?? 'ANALYSIS_FAILED',
      message: configError
        ? 'Analysis service is not configured.'
        : invalid
          ? 'Analysis service returned an invalid response.'
          : 'Analysis could not be completed. Please try again.',
    },
  });
});

export default app;
