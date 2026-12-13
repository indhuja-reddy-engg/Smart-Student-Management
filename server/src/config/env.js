import dotenv from 'dotenv';

dotenv.config();

/**
 * Reads environment variables in one place.
 * If a required variable is missing, the server stops with a clear message
 * instead of failing later with a confusing error.
 */
const required = ['MONGO_URI'];

const missing = required.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error(`Missing environment variables: ${missing.join(', ')}`);
  console.error('Copy server/.env.example to server/.env and fill in the values.');
  process.exit(1);
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  host: process.env.HOST || '127.0.0.1',
  mongoUri: process.env.MONGO_URI,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
};
