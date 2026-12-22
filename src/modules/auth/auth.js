import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import env from "../../config/env.js";
import { getDB, getMongoClient } from "../../config/db.js";
import { sendPasswordResetEmail } from "./email.service.js";

const auth = betterAuth({
  appName: "KrishiHaat",
  baseURL: env.betterAuthUrl,
  secret: env.betterAuthSecret,
  trustedOrigins: [env.frontendOrigin, env.betterAuthUrl],
  database: mongodbAdapter(getDB(), {
    client: getMongoClient(),
  }),
  socialProviders: env.googleClientId
    ? {
        google: {
          clientId: env.googleClientId,
          clientSecret: env.googleClientSecret,
        },
      }
    : {},
  user: {
    additionalFields: {
      accountType: {
        type: "string",
        required: false,
        defaultValue: "buyer",
        input: true,
        returned: true,
      },
      phone: {
        type: "string",
        required: false,
        input: true,
        returned: true,
      },
      district: {
        type: "string",
        required: false,
        input: true,
        returned: true,
      },
      address: {
        type: "string",
        required: false,
        input: true,
        returned: true,
      },
      farmName: {
        type: "string",
        required: false,
        input: true,
        returned: true,
      },
      isVerified: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
        returned: true,
      },
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
        input: false,
        returned: true,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    sendResetPassword: ({ user, url }) => sendPasswordResetEmail({
      to: user.email,
      url,
    }),
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
  },
  plugins: [
    jwt({
      jwt: {
        expirationTime: "15m",
        definePayload: ({ session }) => ({
          sessionId: session.id,
        }),
      },
    }),
  ],
});

export { auth };
