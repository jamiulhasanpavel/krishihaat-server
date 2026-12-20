import env from "../../config/env.js";
import responseHandler from "../../utils/responseHandler.js";
import { initiatePayment, processGatewayCallback } from "./payment.service.js";

function paymentResultUrl(result) {
  const url = new URL("/payment/result", env.frontendOrigin);
  url.searchParams.set("status", result.status);
  url.searchParams.set("orderId", result.orderId);
  return url.toString();
}

async function initiatePaymentController(req, res) {
  const payment = await initiatePayment(req.auth.userId, req.user.email, req.body);
  return responseHandler(res, 200, "Payment session created", payment);
}

async function handleBrowserCallback(req, res) {
  const result = await processGatewayCallback(req.body);
  return res.redirect(303, paymentResultUrl(result));
}

async function handleIpn(req, res) {
  const result = await processGatewayCallback(req.body);
  return responseHandler(res, 200, "Payment notification processed", {
    status: result.status,
  });
}

export { initiatePaymentController, handleBrowserCallback, handleIpn };
