const mongoose = require('mongoose');

let memoryServer;

/**
 * Connects to TEST_MONGODB_URI if set (e.g. a throw-away local/CI database),
 * otherwise starts an in-memory MongoDB. NEVER point TEST_MONGODB_URI at real
 * data: clearDatabase() deletes every document.
 */
async function connectTestDB() {
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server'); // eslint-disable-line global-require
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
  }
  await mongoose.connect(uri);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // build indexes (unique email)
}

async function clearDatabase() {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
}

async function closeTestDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connectTestDB, clearDatabase, closeTestDB };
