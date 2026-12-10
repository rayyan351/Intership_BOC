// Starts the API: load .env, connect to MongoDB, then open the port.
// Loading .env comes first so every module below sees the variables.
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './config/db';
import { createApp } from './app';
import { logger } from './utils/logger';

const PORT = Number(process.env.PORT) || 5000;

// A promise rejected with no .catch, or an exception nobody caught, leaves the
// process in an unknown state. Log it and exit: Render restarts the service.
process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  process.exit(1);
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  process.exit(1);
});

async function main() {
  // Wait for the database before accepting requests, so the first
  // customers never hit an API that cannot read the menu yet.
  await connectDB();

  const app = createApp();
  const server = app.listen(PORT, () => {
    logger.info({ port: PORT }, 'API listening');
  });

  // Render sends SIGTERM before it stops or redeploys the service.
  // Stop taking new requests, let the ones in progress finish (an order
  // halfway through its transaction, for example), then close MongoDB.
  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
    // If something hangs, do not wait forever.
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main();
