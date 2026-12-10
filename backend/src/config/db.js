import mongoose from 'mongoose';

/**
 * Connects to MongoDB using the provided URI.
 * @param {string} uri - MongoDB connection string
 */
export async function connectDB(uri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}

/**
 * Closes the active MongoDB connection.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
