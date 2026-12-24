import path from 'path';
import { fileURLToPath } from 'url';
import express, { type Application, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/environment.js';
import { getDatabaseStatus } from './config/database.js';
import {
  errorHandler,
  notFoundHandler,
} from './middlewares/error.middleware.js';
import { apiRoutes } from './routes/index.js';
import { paymentWebhookHandler } from './modules/payment/payment.route.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

const app: Application = express();

// Security HTTP headers (allow cross-origin loading of public uploaded images)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS configuration (applied before static uploads so images also receive CORS headers)
const allowedOrigins = [
  env.clientUrl,
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
];

const isLocalDevOrigin = (origin: string): boolean => {
  if (env.isProduction) return false;
  return /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(
    origin
  );
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        isLocalDevOrigin(origin)
      ) {
        callback(null, true);
        return;
      }
      callback(new Error('Cross-Origin Request Blocked by Florva V3 CORS Policy'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Public uploaded images (private verification PDFs are stored separately outside /uploads)
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    setHeaders: (res) => {
      res.set('Access-Control-Allow-Origin', '*');
      res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  })
);

// Stripe webhooks MUST receive the raw body before express.json() modifies it
app.post(
  '/api/stripe/webhook',
  express.raw({ type: 'application/json' }),
  paymentWebhookHandler
);
app.post(
  '/api/payments/webhook',
  express.raw({ type: 'application/json' }),
  paymentWebhookHandler
);

// Request body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging in development
if (env.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

// Root API overview
app.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    platform: 'Florva V3 API',
    description:
      'Modular TypeScript RESTful Backend for the Florva Plant Care & Gardening Platform',
    version: '3.0.0',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      products: '/api/products',
      orders: '/api/orders',
      reviews: '/api/reviews',
      services: '/api/services',
      bookings: '/api/bookings',
      plants: '/api/plants',
      dashboards: '/api/dashboard',
      admin: '/api/admin',
      payments: '/api/payments',
      stripeWebhook: '/api/stripe/webhook',
      invoices: '/api/invoices',
    },
  });
});

// System & database health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    status: 'healthy',
    message: 'Florva V3 TypeScript Backend Service is operational',
    timestamp: new Date().toISOString(),
    environment: env.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    database: getDatabaseStatus(),
  });
});

// Mount modular API routes
app.use('/api', apiRoutes);

// 404 & central error handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
