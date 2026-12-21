import express from "express";
import cors from "cors";
import { authHandler } from "./modules/auth/auth.route.js";
import userRoutes from "./modules/user/user.route.js";
import cropRoutes from "./modules/crop/crop.route.js";
import batchRoutes from "./modules/batch/batch.route.js";
import orderRoutes from "./modules/order/order.route.js";
import paymentRoutes from "./modules/payment/payment.route.js";
import aiRoutes from "./modules/ai/ai.route.js";
import operatorRoutes from "./modules/operator/operator.route.js";
import adminRoutes from "./modules/admin/admin.route.js";
import errorHandler from "./middleware/errorHandler.js";
import responseHandler from "./utils/responseHandler.js";
import env from "./config/env.js";

const app = express();

app.use(cors({
  origin: env.frontendOrigin,
  credentials: true,
}));

app.all("/api/auth", authHandler);
app.all("/api/auth/*splat", authHandler);

app.use(express.json());
app.use(express.urlencoded({ extended: false, limit: "32kb" }));
app.use("/api/users", userRoutes);
app.use("/api/crops", cropRoutes);
app.use("/api/batches", batchRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/operator", operatorRoutes);
app.use("/api/admin", adminRoutes);

app.use((req, res) => {
  responseHandler(res, 404, `Route not found: ${req.method} ${req.path}`);
});

app.use(errorHandler);

export default app;
