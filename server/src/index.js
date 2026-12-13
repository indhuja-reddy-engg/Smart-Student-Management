import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';

/**
 * Entry point: connect to the database first, then open the port.
 * The API starts only when the database is ready.
 */
async function start() {
  try {
    await connectDB();
  } catch (err) {
    // Keep the API up so the health check can report the problem.
    console.warn(`Database not connected: ${err.message}`);
    console.warn('Start MongoDB, then check GET /api/health again.');
  }

  try {
    const server = app.listen(env.port, env.host, () => {
      console.log(`API running at http://${env.host}:${env.port}/api/health`);
      console.log(`Environment: ${env.nodeEnv}`);
    });

    const shutdown = async (signal) => {
      console.log(`\n${signal} received, closing server`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error(`Startup failed: ${err.message}`);
    process.exit(1);
  }
}

process.on('unhandledRejection', (reason) => {
  console.error(`Unhandled rejection: ${reason}`);
});

start();
