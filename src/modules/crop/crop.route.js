import { Router } from "express";
import { getCrop, getCrops } from "./crop.controller.js";

const router = Router();

router.get("/", getCrops);
router.get("/:cropId", getCrop);

export default router;
