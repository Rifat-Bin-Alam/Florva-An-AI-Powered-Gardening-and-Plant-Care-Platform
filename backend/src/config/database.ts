import mongoose from 'mongoose';
import { env } from './environment.js';

export interface DatabaseStatus {
  state: string;
  readyState: number;
  isConnected: boolean;
  host: string;
  name: string;
}

/**
 * Connect to the local MongoDB database (reuses existing `florva` database).
 */
export const connectDatabase = async (): Promise<boolean> => {
  try {
    const conn = await mongoose.connect(env.databaseUrl, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(
      `MongoDB connected: ${conn.connection.host}:${conn.connection.port} [Database: ${conn.connection.name}]`
    );
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`MongoDB connection error: ${message}`);
    console.warn(
      'Ensure your local MongoDB service is running (e.g. mongodb://127.0.0.1:27017/florva).'
    );
    return false;
  }
};

export const getDatabaseStatus = (): DatabaseStatus => {
  const states = ['Disconnected', 'Connected', 'Connecting', 'Disconnecting'];
  const stateIndex = mongoose.connection.readyState;
  return {
    state: states[stateIndex] || 'Unknown',
    readyState: stateIndex,
    isConnected: stateIndex === 1,
    host: mongoose.connection.host || '127.0.0.1',
    name: mongoose.connection.name || 'florva',
  };
};
