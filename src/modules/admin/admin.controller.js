import responseHandler from "../../utils/responseHandler.js";
import {
  approveOperator,
  getAdminOverview,
  listPendingOperatorRequests,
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

export { getOverview, getPendingOperators, approveOperatorRequest };
