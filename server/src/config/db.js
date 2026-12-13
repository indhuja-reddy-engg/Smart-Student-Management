import mongoose from 'mongoose';
import { env } from './env.js';

/**
 * Opens one shared connection to MongoDB.
 * Mongoose pools connections, so the app calls this only once at startup.
 */
export async function connectDB() {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    console.log(`MongoDB connected: ${mongoose.connection.name}`);
  });

  mongoose.connection.on('error', (err) => {
    console.error(`MongoDB error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });

  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.connection.close();
  console.log('MongoDB connection closed');
}

/**
 * 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting.
 * The health check uses this to report the real database state.
 */
export function getDBState() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}
