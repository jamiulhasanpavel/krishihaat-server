import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import env from "../../config/env.js";
import { getDB, getMongoClient } from "../../config/db.js";

const auth = betterAuth({
  appName: "KrishiHaat",
  baseURL: env.betterAuthUrl,
  secret: env.betterAuthSecret,
  trustedOrigins: [env.frontendOrigin, env.betterAuthUrl],
  database: mongodbAdapter(getDB(), {
    client: getMongoClient(),
  }),
  user: {
    additionalFields: {
      accountType: {
        type: "string",
        required: false,
        defaultValue: "buyer",
        input: true,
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
