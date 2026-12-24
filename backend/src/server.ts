import { env } from './config/environment.js';
import { connectDatabase } from './config/database.js';
import app from './app.js';

const startServer = async (): Promise<void> => {
  await connectDatabase();

  const server = app.listen(env.port, () => {
    console.log('==========================================');
    console.log('FLORVA V3 API SERVER STARTED (TypeScript)');
    console.log(`Environment: ${env.nodeEnv}`);
    console.log(`Server URL:  http://localhost:${env.port}`);
    console.log(`Health:      http://localhost:${env.port}/api/health`);
    if (!env.isStripeConfigured) {
      console.warn(
        'Stripe Notice: STRIPE_SECRET_KEY is not configured with a real Test Mode key in backend/.env. Online Checkout redirects will return 503 until configured.'
      );
    }
    console.log('==========================================');
  });

  process.on('unhandledRejection', (err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Unhandled Rejection: ${message}`);
  });

  process.on('SIGTERM', () => {
    console.log('SIGTERM received. Shutting down Florva V3 server...');
    server.close(() => {
      console.log('Server stopped.');
    });
  });
};

void startServer();
