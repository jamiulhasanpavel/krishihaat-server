import { Router } from "express";
import verifyToken from "../../middleware/verifyToken.js";
import verifyUser from "../../middleware/verifyUser.js";
import {
  handleBrowserCallback,
  handleIpn,
  initiatePaymentController,
} from "./payment.controller.js";

const router = Router();

router.post("/initiate", verifyToken, verifyUser, initiatePaymentController);
router.post("/callback/success", handleBrowserCallback);
router.post("/callback/fail", handleBrowserCallback);
router.post("/callback/cancel", handleBrowserCallback);
router.post("/ipn", handleIpn);

export default router;
