import { getDBState } from '../config/db.js';
import { env } from '../config/env.js';

/**
 * GET /api/health
 * Tells a developer or a hosting check if the API is up and if the
 * database connection is alive.
 */
export function getHealth(req, res) {
  const dbState = getDBState();

  res.status(200).json({
    success: true,
    message: 'Smart Student Management API is running',
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    database: dbState,
    timestamp: new Date().toISOString(),
  });
}
