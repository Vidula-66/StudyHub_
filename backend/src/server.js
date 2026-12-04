import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';

let server;

async function startServer() {
  try {
    await connectDatabase();
    server = app.listen(env.port, () => {
      logger.info('StudyHub API server listening', {
        port: env.port,
        env: env.nodeEnv,
      });
    });
  } catch (err) {
    logger.error('Failed to start StudyHub API server', {
      errorName: err?.name,
      errorMessage: err?.message,
    });
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info('Shutting down StudyHub API server', { signal });
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
