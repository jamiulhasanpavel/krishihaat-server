import { Router } from "express";
import verifyToken from "../../middleware/verifyToken.js";
import verifyUser from "../../middleware/verifyUser.js";
import verifyAdmin from "../../middleware/verifyAdmin.js";
import {
  createCrop,
  deleteCrop,
  getCrops,
  updateCrop,
} from "../crop/crop.controller.js";
import {
  approveOperatorRequest,
  getOverview,
  getPendingOperators,
  getUsers,
  verifyUser as verifyUserController,
  getBatches,
  getPayments,
} from "./admin.controller.js";

const router = Router();

router.use(verifyToken, verifyUser, verifyAdmin);
router.get("/overview", getOverview);
router.get("/operators/pending", getPendingOperators);
router.patch("/operators/:operatorId/approve", approveOperatorRequest);
router.get("/users", getUsers);
router.patch("/users/:userId/verify", verifyUserController);
router.get("/batches", getBatches);
router.get("/payments", getPayments);
router.get("/crops", getCrops);
router.post("/crops", createCrop);
router.patch("/crops/:cropId", updateCrop);
router.delete("/crops/:cropId", deleteCrop);

export default router;
