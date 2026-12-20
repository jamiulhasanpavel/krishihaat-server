import { MongoClient } from "mongodb";
import dns from "node:dns";
import env from "./env.js";

if (env.mongodbDnsServer) {
  dns.setServers([env.mongodbDnsServer]);
}

const client = new MongoClient(env.mongodbUri);
const database = client.db(env.mongodbDbName);
let connectionPromise;

function connectDB() {
  if (!connectionPromise) {
    connectionPromise = client
      .connect()
      .then(() => {
        console.log("MongoDB successfully connected");
        return database;
      })
      .catch((error) => {
        connectionPromise = undefined;
        throw error;
      });
  }

  return connectionPromise;
}

function getDB() {
  return database;
}

function getMongoClient() {
  return client;
}

async function closeDB() {
  if (!connectionPromise) {
    return;
  }

  await client.close();
  connectionPromise = undefined;
}

export {
  connectDB,
  getDB,
  getMongoClient,
  closeDB,
};
