const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod = null;
let isConnected = false;

async function connectMongo() {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // 1. Check if MONGODB_URI is provided in environment (e.g. Atlas or external host)
  const uri = process.env.MONGODB_URI;
  if (uri) {
    try {
      console.log('🔌 Connecting to MongoDB via MONGODB_URI...');
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      isConnected = true;
      console.log('✅ Connected to external MongoDB successfully.');
      return mongoose.connection;
    } catch (err) {
      console.warn('⚠️ Could not connect to MONGODB_URI, falling back to embedded/memory MongoDB:', err.message);
    }
  }

  // 2. Try default local MongoDB port (27017)
  try {
    await mongoose.connect('mongodb://127.0.0.1:27017/college_connect', { serverSelectionTimeoutMS: 1500 });
    isConnected = true;
    console.log('✅ Connected to local MongoDB at mongodb://127.0.0.1:27017/college_connect');
    return mongoose.connection;
  } catch (e) {
    // Local MongoDB not running, gracefully proceed to embedded MongoMemoryServer
  }

  if (process.env.NODE_ENV === 'production') {
    console.warn('MongoDB is unavailable and embedded MongoDB is disabled in production.');
    return null;
  }

  // 3. Start embedded MongoMemoryServer
  try {
    console.log('🚀 Starting embedded MongoMemoryServer for instant zero-dependency execution...');
    mongod = await MongoMemoryServer.create({
      instance: {
        dbName: 'college_connect'
      }
    });
    const memoryUri = mongod.getUri();
    await mongoose.connect(memoryUri);
    isConnected = true;
    console.log(`✅ Connected to embedded MongoDB at ${memoryUri}`);
    return mongoose.connection;
  } catch (err) {
    console.error('❌ Failed to start embedded MongoMemoryServer:', err.message);
    throw err;
  }
}

async function closeMongo() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongod) {
    await mongod.stop();
  }
  isConnected = false;
}

module.exports = {
  connectMongo,
  closeMongo,
  mongoose
};
