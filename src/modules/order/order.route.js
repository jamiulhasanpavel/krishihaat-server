import { Router } from "express";
import verifyToken from "../../middleware/verifyToken.js";
import verifyUser from "../../middleware/verifyUser.js";
import verifyBuyer from "../../middleware/verifyBuyer.js";
import {
  createOrderController,
  getBuyerOrder,
  getBuyerOrders,
} from "./order.controller.js";

const router = Router();

router.use(verifyToken, verifyUser, verifyBuyer);
router.post("/", createOrderController);
router.get("/", getBuyerOrders);
router.get("/:orderId", getBuyerOrder);

export default router;
