import env from "../../config/env.js";
import { isSslCommerzConfigured } from "../../config/sslcommerz.js";
import responseHandler from "../../utils/responseHandler.js";
import {
  initiatePayment,
  listBuyerPayments,
  processGatewayCallback,
} from "./payment.service.js";

function paymentResultUrl(result) {
  const url = new URL("/payment/result", env.frontendOrigin);
  url.searchParams.set("status", result.status);
  url.searchParams.set("orderId", result.orderId);
  return url.toString();
}

function getPaymentReadiness(_req, res) {
  return responseHandler(res, 200, "Payment readiness retrieved", {
    available: isSslCommerzConfigured(),
  });
}

async function getBuyerPayments(req, res) {
  const payments = await listBuyerPayments(req.auth.userId, req.query);
  return responseHandler(res, 200, "Payments retrieved successfully", payments);
}

async function initiatePaymentController(req, res) {
  const payment = await initiatePayment(req.auth.userId, req.user.email, req.body);
  return responseHandler(res, 200, "Payment session created", payment);
}

async function handleBrowserCallback(req, res) {
  const payload = {
    ...(req.query || {}),
    ...(req.body || {}),
  };
  const result = await processGatewayCallback(payload);
  return res.redirect(303, paymentResultUrl(result));
}

async function handleIpn(req, res) {
  const result = await processGatewayCallback(req.body);
  return responseHandler(res, 200, "Payment notification processed", {
    status: result.status,
  });
}

export {
  getPaymentReadiness,
  getBuyerPayments,
  initiatePaymentController,
  handleBrowserCallback,
  handleIpn,
};
