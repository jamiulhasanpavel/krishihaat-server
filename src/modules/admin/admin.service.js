import { toBatchResponse } from "../batch/batch.service.js";
import {
  approveOperatorRequest,
  findPendingOperators,
  getAdminOverviewData,
} from "./admin.model.js";

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function parsePageValue(value, field, defaultValue, maximum) {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw createHttpError(400, `Invalid ${field}`);
  }

  const number = Number(value);
  if (!Number.isSafeInteger(number) || number > maximum) {
    throw createHttpError(400, `Invalid ${field}`);
  }

  return number;
}

async function getAdminOverview() {
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);

  const overview = await getAdminOverviewData(startOfToday);

  return {
    summary: overview.summary[0] || {
      batchCount: 0,
      availableListings: 0,
      availableStockKg: 0,
      districtCount: 0,
    },
    categories: overview.categories,
    upcomingBatches: overview.upcomingBatches.map(toBatchResponse),
  };
}

async function listPendingOperatorRequests(query) {
  const page = parsePageValue(query.page, "page", 1, 10000);
  const limit = parsePageValue(query.limit, "limit", 20, 100);
  const result = await findPendingOperators((page - 1) * limit, limit);

  return {
    items: result.items.map((operator) => ({
      id: operator._id.toString(),
      name: operator.name,
      email: operator.email,
      phone: operator.phone ?? null,
      district: operator.district ?? null,
      createdAt: operator.createdAt,
    })),
    pagination: {
      page,
      limit,
      totalItems: result.totalItems,
      totalPages: Math.ceil(result.totalItems / limit),
    },
  };
}

async function approveOperator(userId) {
  if (typeof userId !== "string" || !userId.trim() || userId.length > 128) {
    throw createHttpError(400, "Invalid operator ID");
  }

  const approved = await approveOperatorRequest(userId, new Date());
  if (!approved) {
    throw createHttpError(409, "Operator request is no longer pending");
  }

  return { id: userId, role: "operator" };
}

export { getAdminOverview, listPendingOperatorRequests, approveOperator };
