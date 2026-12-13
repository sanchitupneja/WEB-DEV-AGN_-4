const { MongoClient } = require('mongodb');

let client = null;
let db = null;
let connected = false;

/**
 * Connect to MongoDB using the native MongoDB driver.
 * Creates required indexes on initial connection.
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/secure_connect_lab4';

  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000
  });

  await client.connect();
  // Verify the connection with an explicit ping command
  await client.db().command({ ping: 1 });

  db = client.db();
  connected = true;

  // Ensure email uniqueness at the database level
  await db.collection('users').createIndex({ email: 1 }, { unique: true });

  console.log(`[DB] MongoDB connected successfully to database: ${db.databaseName}`);
  return db;
}

/**
 * Return the active MongoDB database instance.
 */
function getDB() {
  if (!db) {
    throw new Error('Database not initialized. Call connectDB() first.');
  }
  return db;
}

/**
 * Return current database connection status.
 */
function isDBConnected() {
  return connected;
}

/**
 * Gracefully close the MongoDB client connection.
 */
async function closeDB() {
  if (client) {
    await client.close();
    connected = false;
    db = null;
    client = null;
    console.log('[DB] MongoDB connection closed.');
  }
}

module.exports = {
  connectDB,
  getDB,
  isDBConnected,
  closeDB
};
