const { MongoClient } = require("mongodb");
const env = require("./env");

let client;
let database;
let connectionPromise;

function connectDB() {
  if (database) {
    return Promise.resolve(database);
  }

  if (!connectionPromise) {
    client = new MongoClient(env.mongodbUri);
    connectionPromise = client
      .connect()
      .then(() => {
        database = client.db(env.mongodbDbName);
        return database;
      })
      .catch((error) => {
        client = undefined;
        connectionPromise = undefined;
        throw error;
      });
  }

  return connectionPromise;
}

function getDB() {
  if (!database) {
    throw new Error("MongoDB is not connected; call connectDB() first");
  }

  return database;
}

async function closeDB() {
  if (!client) {
    return;
  }

  const activeClient = client;
  await activeClient.close();
  client = undefined;
  database = undefined;
  connectionPromise = undefined;
}

module.exports = {
  connectDB,
  getDB,
  closeDB,
};
