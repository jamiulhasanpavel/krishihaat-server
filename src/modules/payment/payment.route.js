import { Router } from "express";
import verifyToken from "../../middleware/verifyToken.js";
import verifyUser from "../../middleware/verifyUser.js";
import verifyBuyer from "../../middleware/verifyBuyer.js";
import {
  getPaymentReadiness,
  getBuyerPayments,
  handleBrowserCallback,
  handleIpn,
  initiatePaymentController,
} from "./payment.controller.js";

const router = Router();

router.get("/readiness", verifyToken, verifyUser, verifyBuyer, getPaymentReadiness);
router.get("/", verifyToken, verifyUser, verifyBuyer, getBuyerPayments);
router.post("/initiate", verifyToken, verifyUser, verifyBuyer, initiatePaymentController);
router.all("/callback/success", handleBrowserCallback);
router.all("/callback/fail", handleBrowserCallback);
router.all("/callback/cancel", handleBrowserCallback);
router.post("/ipn", handleIpn);

export default router;
