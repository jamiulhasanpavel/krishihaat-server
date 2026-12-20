import { Router } from "express";
import { getBatch, getBatches } from "./batch.controller.js";

const router = Router();

router.get("/", getBatches);
router.get("/:batchId", getBatch);

export default router;
