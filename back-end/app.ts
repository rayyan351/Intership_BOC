// Builds the Express app: middleware and routes, nothing else.
// It does not connect to MongoDB or open a port. That happens in main.ts.
// Keeping them apart lets the tests create the app and send it requests
// in memory (with Supertest) without starting a real server.
import path from 'path';
import express from 'express';
import cors from 'cors';
import compression from 'compression';

import { requestLogger } from './middleware/requestLogger';
import { notFound, errorHandler } from './middleware/errorHandler';
import { AppError } from './utils/AppError';
import { logger } from './utils/logger';
import healthRoutes from './routes/healthRoutes';

import authRoutes from './routes/authRoutes';
import productRoutes from './routes/productRoutes';
import categoryRoutes from './routes/categoryRoutes';
import dealRoutes from './routes/dealRoutes';
import sectionRoutes from './routes/sectionRoutes';
import dealCategoryRoutes from './routes/dealCategoryRoutes';
import settingRoutes from './routes/settingRoutes';
import branchRoutes from './routes/branchRoutes';
import staffRoutes from './routes/staffRoutes';
import roleRoutes from './routes/roleRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import supplierRoutes from './routes/supplierRoutes';
import recipeRoutes from './routes/recipeRoutes';
import orderRoutes from './routes/orderRoutes';
import purchaseOrderRoutes from './routes/purchaseOrderRoutes';
import stocktakeRoutes from './routes/stocktakeRoutes';
import autoReorderRoutes from './routes/autoReorderRoutes';
import batchRoutes from './routes/batchRoutes';
import deliveryAreaRoutes from './routes/deliveryAreaRoutes';

// Allowed origins come from FRONTEND_URL (comma-separated for more than one).
// localhost:3000 is always permitted so local development works without config.
function allowedOrigins(): string[] {
  return [
    'http://localhost:3000',
    ...(process.env.FRONTEND_URL || '')
      .split(',')
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean),
  ];
}

// Vercel builds a fresh subdomain for every preview deploy, so those are
// matched by pattern rather than listed one by one.
const isVercelPreview = (origin: string) => /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin);

export function createApp() {
  const app = express();
  const origins = allowedOrigins();

  // First, so every later log line and error carries the request ID.
  app.use(requestLogger);

  app.use(
    cors({
      origin: (origin, callback) => {
        // No Origin header: same-origin requests, curl, health checks.
        if (!origin) return callback(null, true);

        const normalized = origin.replace(/\/$/, '');
        if (origins.includes(normalized) || isVercelPreview(normalized)) {
          return callback(null, true);
        }

        logger.warn({ origin }, 'CORS blocked origin');
        return callback(new AppError(403, 'CORS_BLOCKED', 'This website is not allowed to call the API.'));
      },
      credentials: true,
    })
  );

  // Gzip-compress JSON and static responses: a little CPU for much smaller payloads.
  app.use(compression());

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Uploaded filenames are timestamp-suffixed by multer and never reused, so a
  // given URL's content never changes: safe to cache for a long time.
  app.use(
    '/uploads',
    express.static(path.join(__dirname, 'assets/uploads'), {
      maxAge: '7d',
      immutable: true,
    })
  );

  app.use('/health', healthRoutes);

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/deals', dealRoutes);
  app.use('/api/sections', sectionRoutes);
  app.use('/api/deal-categories', dealCategoryRoutes);
  app.use('/api/settings', settingRoutes);
  app.use('/api/branches', branchRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/roles', roleRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/suppliers', supplierRoutes);
  app.use('/api/recipes', recipeRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/purchase-orders', purchaseOrderRoutes);
  app.use('/api/inventory/stocktakes', stocktakeRoutes);
  app.use('/api/inventory/auto-reorder', autoReorderRoutes);
  app.use('/api/inventory/batches', batchRoutes);
  app.use('/api/delivery-areas', deliveryAreaRoutes);

  app.get('/', (_req, res) => {
    res.send('Burger O Clock API is running...');
  });

  // These two must stay last: nothing matched, then anything that failed.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
