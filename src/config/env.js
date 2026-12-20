const dotenv = require("dotenv");

const dotenvResult = dotenv.config();
if (dotenvResult.error && dotenvResult.error.code !== "ENOENT") {
  throw dotenvResult.error;
}

const mongodbUri = process.env.MONGODB_URI;
if (!mongodbUri) {
  throw new Error("Missing required environment variable: MONGODB_URI");
}

if (!/^mongodb(?:\+srv)?:\/\//.test(mongodbUri)) {
  throw new Error("MONGODB_URI must use the mongodb:// or mongodb+srv:// scheme");
}

const mongodbDbName = process.env.MONGODB_DB_NAME;
if (!mongodbDbName) {
  throw new Error("Missing required environment variable: MONGODB_DB_NAME");
}

const parsedPort = Number(process.env.PORT || 5000);
if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

module.exports = {
  mongodbUri,
  mongodbDbName,
  port: parsedPort,
};
