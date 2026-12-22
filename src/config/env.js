import dotenv from "dotenv";
import { isIP } from "node:net";

const dotenvResult = dotenv.config();
if (dotenvResult.error && dotenvResult.error.code !== "ENOENT") {
  throw dotenvResult.error;
}

const mongodbUri = process.env.MONGODB_URL || process.env.MONGODB_URI;
if (!mongodbUri) {
  throw new Error("Missing required environment variable: MONGODB_URL");
}

if (!/^mongodb(?:\+srv)?:\/\//.test(mongodbUri)) {
  throw new Error("MONGODB_URI must use the mongodb:// or mongodb+srv:// scheme");
}

const mongodbDbName = process.env.MONGODB_DB_NAME || "krishihaat";
const mongodbDnsServer = process.env.MONGODB_DNS_SERVER;
if (mongodbDnsServer && !isIP(mongodbDnsServer)) {
  throw new Error("MONGODB_DNS_SERVER must be an IPv4 or IPv6 address");
}

const parsedPort = Number(process.env.PORT || 5000);
if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const betterAuthSecret = process.env.BETTER_AUTH_SECRET;
if (!betterAuthSecret || Buffer.byteLength(betterAuthSecret, "utf8") < 32) {
  throw new Error("BETTER_AUTH_SECRET must be at least 32 bytes");
}

const betterAuthUrl = process.env.BETTER_AUTH_URL;
if (!betterAuthUrl) {
  throw new Error("Missing required environment variable: BETTER_AUTH_URL");
}

let parsedBetterAuthUrl;
try {
  parsedBetterAuthUrl = new URL(betterAuthUrl);
} catch {
  throw new Error("BETTER_AUTH_URL must be a valid HTTP or HTTPS URL");
}

if (
  !["http:", "https:"].includes(parsedBetterAuthUrl.protocol) ||
  parsedBetterAuthUrl.username ||
  parsedBetterAuthUrl.password
) {
  throw new Error("BETTER_AUTH_URL must be a valid HTTP or HTTPS URL");
}

const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
let parsedFrontendUrl;
try {
  parsedFrontendUrl = new URL(frontendUrl);
} catch {
  throw new Error("FRONTEND_URL must be a valid HTTP or HTTPS URL");
}

if (
  !["http:", "https:"].includes(parsedFrontendUrl.protocol) ||
  parsedFrontendUrl.username ||
  parsedFrontendUrl.password
) {
  throw new Error("FRONTEND_URL must be a valid HTTP or HTTPS URL");
}

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
if (Boolean(googleClientId) !== Boolean(googleClientSecret)) {
  throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together");
}

const smtpHost = process.env.SMTP_HOST?.trim();
const smtpPort = Number(process.env.SMTP_PORT || 587);
if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
  throw new Error("SMTP_PORT must be an integer between 1 and 65535");
}

const smtpSecureValue = (process.env.SMTP_SECURE || "false").toLowerCase();
if (!["true", "false"].includes(smtpSecureValue)) {
  throw new Error("SMTP_SECURE must be either true or false");
}

const smtpUser = process.env.SMTP_USER?.trim();
const smtpPassword = process.env.SMTP_PASSWORD;
const smtpFrom = process.env.SMTP_FROM?.trim();
const smtpFields = [smtpHost, smtpUser, smtpPassword, smtpFrom];
const smtpConfigured = smtpFields.every((value) => Boolean(value?.trim()));
if (smtpFields.some((value) => Boolean(value?.trim())) && !smtpConfigured) {
  throw new Error("SMTP_HOST, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM must be configured together");
}

const sslCommerzMode = process.env.SSLCOMMERZ_MODE;
if (sslCommerzMode && !["sandbox", "live"].includes(sslCommerzMode)) {
  throw new Error("SSLCOMMERZ_MODE must be either sandbox or live");
}

const sslCommerzBackendUrl = process.env.SSLCOMMERZ_BACKEND_URL;
let parsedSslCommerzBackendUrl;
if (sslCommerzBackendUrl) {
  try {
    parsedSslCommerzBackendUrl = new URL(sslCommerzBackendUrl);
  } catch {
    throw new Error("SSLCOMMERZ_BACKEND_URL must be a valid HTTP or HTTPS URL");
  }

  if (
    !["http:", "https:"].includes(parsedSslCommerzBackendUrl.protocol) ||
    parsedSslCommerzBackendUrl.username ||
    parsedSslCommerzBackendUrl.password ||
    parsedSslCommerzBackendUrl.search ||
    parsedSslCommerzBackendUrl.hash
  ) {
    throw new Error("SSLCOMMERZ_BACKEND_URL must be a valid HTTP or HTTPS base URL");
  }
}

const geminiModel = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
if (geminiModel && !/^[a-zA-Z0-9._-]{1,100}$/.test(geminiModel)) {
  throw new Error("GEMINI_MODEL contains invalid characters");
}

const env = {
  mongodbUri,
  mongodbDbName,
  mongodbDnsServer,
  port: parsedPort,
  betterAuthSecret,
  betterAuthUrl,
  frontendOrigin: parsedFrontendUrl.origin,
  googleClientId,
  googleClientSecret,
  smtpHost,
  smtpPort,
  smtpSecure: smtpSecureValue === "true",
  smtpUser,
  smtpPassword,
  smtpFrom,
  smtpConfigured,
  sslCommerzMode,
  sslCommerzStoreId: process.env.SSLCOMMERZ_STORE_ID,
  sslCommerzStorePassword: process.env.SSLCOMMERZ_STORE_PASSWORD,
  sslCommerzBackendUrl: parsedSslCommerzBackendUrl?.origin,
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel,
};

export default env;
