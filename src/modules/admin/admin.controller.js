import responseHandler from "../../utils/responseHandler.js";
import {
  approveOperator,
  getAdminOverview,
  listAdminBatches,
  listAdminPayments,
  listPendingOperatorRequests,
  listUsers,
  verifyOperatorUser,
} from "./admin.service.js";

async function getOverview(_req, res) {
  const overview = await getAdminOverview();
  return responseHandler(res, 200, "Admin overview retrieved successfully", overview);
}

async function getPendingOperators(req, res) {
  const requests = await listPendingOperatorRequests(req.query);
  return responseHandler(res, 200, "Operator requests retrieved successfully", requests);
}

async function approveOperatorRequest(req, res) {
  const operator = await approveOperator(req.params.operatorId);
  return responseHandler(res, 200, "Operator approved successfully", operator);
}

async function getUsers(req, res) {
  const users = await listUsers(req.query);
  return responseHandler(res, 200, "Users retrieved successfully", users);
}

async function verifyUser(req, res) {
  const user = await verifyOperatorUser(req.params.userId, req.body);
  return responseHandler(res, 200, "Operator verification updated", user);
}

async function getBatches(req, res) {
  const batches = await listAdminBatches(req.query);
  return responseHandler(res, 200, "Batches retrieved successfully", batches);
}

async function getPayments(req, res) {
  const payments = await listAdminPayments(req.query);
  return responseHandler(res, 200, "Payments retrieved successfully", payments);
}

export {
  getOverview,
  getPendingOperators,
  approveOperatorRequest,
  getUsers,
  verifyUser,
  getBatches,
  getPayments,
};
