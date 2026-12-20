import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import env from "../../config/env.js";
import { getDB, getMongoClient } from "../../config/db.js";

const auth = betterAuth({
  appName: "KrishiHaat",
  baseURL: env.betterAuthUrl,
  secret: env.betterAuthSecret,
  database: mongodbAdapter(getDB(), {
    client: getMongoClient(),
  }),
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
