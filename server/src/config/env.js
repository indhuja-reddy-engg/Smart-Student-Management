import dotenv from 'dotenv';

dotenv.config();

/**
 * Reads environment variables in one place.
 * If a required variable is missing, the server stops with a clear message
 * instead of failing later with a confusing error.
 *
 * Optional integrations (Gemini, Google Calendar) never stop the server.
 * The API reports them as "not configured" instead.
 */
const required = ['MONGO_URI'];

const missing = required.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error(`Missing environment variables: ${missing.join(', ')}`);
  console.error('Copy server/.env.example to server/.env and fill in the values.');
  process.exit(1);
}

const nodeEnv = process.env.NODE_ENV || 'development';
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT) || 5000;

if (nodeEnv === 'production' && !process.env.JWT_SECRET) {
  console.error('JWT_SECRET must be set in production.');
  process.exit(1);
}

export const env = {
  nodeEnv,
  port,
  host,
  mongoUri: process.env.MONGO_URI,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  serverUrl: process.env.SERVER_URL || `http://${host}:${port}`,
  // Development fallback only. Production refuses to start without a real secret.
  jwtSecret: process.env.JWT_SECRET || 'dev-only-smart-student-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri:
      process.env.GOOGLE_REDIRECT_URI ||
      `${process.env.SERVER_URL || `http://${host}:${port}`}/api/calendar/callback`,
  },
};

export const integrations = {
  gemini: Boolean(env.geminiApiKey),
  googleCalendar: Boolean(env.google.clientId && env.google.clientSecret),
};
