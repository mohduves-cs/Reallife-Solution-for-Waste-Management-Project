const mongoose = require('mongoose');

const cache = (global._mongooseCache ||= { conn: null, promise: null });

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI environment variable is not set.');
  if (cache.conn && mongoose.connection.readyState === 1) return cache.conn;
  cache.promise ||= mongoose
    .connect(uri, { bufferCommands: false, maxPoolSize: 10, serverSelectionTimeoutMS: 8000 })
    .then((m) => m);
  try {
    return (cache.conn = await cache.promise);
  } catch (err) {
    cache.promise = null;
    throw err;
  }
}

module.exports = { connectDB };
