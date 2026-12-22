import { Router } from "express";
import verifyToken from "../../middleware/verifyToken.js";
import verifyUser from "../../middleware/verifyUser.js";
import verifyOperator from "../../middleware/verifyOperator.js";
import {
  createBatch,
  deleteDraftBatch,
  getBatch,
  getBatches,
  getOrders,
  getStats,
  updateBatch,
} from "./operator.controller.js";

const router = Router();

router.use(verifyToken, verifyUser, verifyOperator);
router.get("/stats", getStats);
router.get("/orders", getOrders);
router.get("/batches", getBatches);
router.post("/batches", createBatch);
router.get("/batches/:batchId", getBatch);
router.patch("/batches/:batchId", updateBatch);
router.delete("/batches/:batchId", deleteDraftBatch);

export default router;
