import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";

const authHandler = toNodeHandler(auth);

export { authHandler };
