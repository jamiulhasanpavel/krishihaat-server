import express from "express";
import { authHandler } from "./modules/auth/auth.route.js";
import errorHandler from "./middleware/errorHandler.js";
import responseHandler from "./utils/responseHandler.js";

const app = express();

app.all("/api/auth", authHandler);
app.all("/api/auth/*splat", authHandler);

app.use(express.json());

app.use((req, res) => {
  responseHandler(res, 404, `Route not found: ${req.method} ${req.path}`);
});

app.use(errorHandler);

export default app;
