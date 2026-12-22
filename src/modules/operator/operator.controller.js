import responseHandler from "../../utils/responseHandler.js";
import {
  createOperatorBatch,
  getOperatorBatch,
  listOperatorBatches,
  listOperatorOrders,
  removeOperatorDraft,
  getOperatorStats,
  updateOperatorBatch,
} from "./operator.service.js";

async function getBatches(req, res) {
  const batches = await listOperatorBatches(req.user.id, req.query);
  return responseHandler(res, 200, "Operator batches retrieved successfully", batches);
}

async function getOrders(req, res) {
  const orders = await listOperatorOrders(req.user.id, req.query);
  return responseHandler(res, 200, "Operator orders retrieved successfully", orders);
}

async function getBatch(req, res) {
  const batch = await getOperatorBatch(req.user.id, req.params.batchId);
  return responseHandler(res, 200, "Operator batch retrieved successfully", batch);
}

async function createBatch(req, res) {
  const batch = await createOperatorBatch(req.user, req.body);
  return responseHandler(res, 201, "Batch created successfully", batch);
}

async function updateBatch(req, res) {
  const batch = await updateOperatorBatch(req.user.id, req.params.batchId, req.body);
  return responseHandler(res, 200, "Batch updated successfully", batch);
}

async function deleteDraftBatch(req, res) {
  const result = await removeOperatorDraft(req.user.id, req.params.batchId);
  return responseHandler(res, 200, "Draft batch deleted successfully", result);
}

async function getStats(req, res) {
  const stats = await getOperatorStats(req.user.id);
  return responseHandler(res, 200, "Operator stats retrieved successfully", stats);
}

export { getBatches, getOrders, getBatch, createBatch, updateBatch, deleteDraftBatch, getStats };
