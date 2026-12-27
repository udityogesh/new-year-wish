/**
 * Database Connection (MongoDB + Mongoose)
 * ----------------------------------------
 * Configures connection pooling so the app smoothly handles
 * 500+ users and bursts of concurrent requests without opening
 * a brand-new database connection for every request.
 */

const dns = require('dns');
const mongoose = require('mongoose');

async function connectDB() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error(
      'Missing MONGODB_URI in your .env file. Copy backend/.env.example to backend/.env and add your MongoDB connection string.'
    );
  }

  // Fail fast with clear errors instead of hanging silently when DB is down
  mongoose.set('strictQuery', true);

  const options = {
    maxPoolSize: 25,           // Up to 25 simultaneous MongoDB connections (plenty for 500+ concurrent requests)
    minPoolSize: 2,            // Keep 2 connections warm so first requests stay snappy
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  };

  try {
    await mongoose.connect(mongoUri, options);
  } catch (err) {
    // Some Windows networks/resolvers refuse SRV lookups (querySrv ECONNREFUSED)
    // used by mongodb+srv:// Atlas links. Retry once with Google/Cloudflare public DNS.
    const isSrvDnsError =
      mongoUri.startsWith('mongodb+srv://') &&
      /querySrv|ECONNREFUSED|ESERVFAIL|ETIMEOUT/i.test(err.message);

    if (!isSrvDnsError) {
      throw err;
    }

    console.warn('Local DNS refused MongoDB SRV lookup; retrying with public DNS (8.8.8.8 / 1.1.1.1)...');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(mongoUri, options);
  }

  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB runtime error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected.');
  });
}

module.exports = connectDB;

