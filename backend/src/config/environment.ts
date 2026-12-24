import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env regardless of where the process is started from
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const databaseUrl = process.env.DATABASE_URL || process.env.MONGODB_URI;
const jwtSecret = process.env.JWT_SECRET;

const missingVars: string[] = [];
if (!databaseUrl || !databaseUrl.trim()) {
  missingVars.push('DATABASE_URL');
}
if (!jwtSecret || !jwtSecret.trim()) {
  missingVars.push('JWT_SECRET');
}

if (missingVars.length > 0) {
  throw new Error(
    `Missing required environment variable(s): ${missingVars.join(', ')}. ` +
      'Please check backend/.env (see backend/.env.example).'
  );
}

const stripeSecretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
const stripePublishableKey = (process.env.STRIPE_PUBLISHABLE_KEY || '').trim();
const stripeWebhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();

const isStripeConfigured =
  (stripeSecretKey.startsWith('sk_test_') ||
    stripeSecretKey.startsWith('sk_live_') ||
    stripeSecretKey.startsWith('rk_test_') ||
    stripeSecretKey.startsWith('rk_live_')) &&
  !stripeSecretKey.includes('REPLACE_WITH');

const isStripeWebhookConfigured =
  stripeWebhookSecret.startsWith('whsec_') &&
  !stripeWebhookSecret.includes('your_webhook_secret');

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
  databaseUrl: databaseUrl!.trim(),
  jwtSecret: jwtSecret!.trim(),
  jwtExpire: process.env.JWT_EXPIRE || '7d',
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(
    /\/+$/,
    ''
  ),
  stripeSecretKey,
  stripePublishableKey,
  stripeWebhookSecret,
  isStripeConfigured,
  isStripeWebhookConfigured,
};
