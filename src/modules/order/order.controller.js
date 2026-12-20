import responseHandler from "../../utils/responseHandler.js";
import {
  createOrder,
  getBuyerOrderById,
  listBuyerOrders,
} from "./order.service.js";

async function createOrderController(req, res) {
  const order = await createOrder(req.auth.userId, req.body);
  return responseHandler(res, 201, "Order created successfully", order);
}

async function getBuyerOrders(req, res) {
  const orders = await listBuyerOrders(req.auth.userId, req.query);
  return responseHandler(res, 200, "Orders retrieved successfully", orders);
}

async function getBuyerOrder(req, res) {
  const order = await getBuyerOrderById(req.params.orderId, req.auth.userId);
  return responseHandler(res, 200, "Order retrieved successfully", order);
}

export { createOrderController, getBuyerOrders, getBuyerOrder };
