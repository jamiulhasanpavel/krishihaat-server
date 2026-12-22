import { toBatchResponse } from "../batch/batch.service.js";
import { getDB } from "../../config/db.js";
import {
  approveOperatorRequest,
  findPendingOperators,
  findAdminBatches,
  findAdminPayments,
  findUsers,
  getAdminOverviewData,
  setUserVerification,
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
  const [userStats] = await getDB().collection("user").aggregate([
    {
      $facet: {
        totals: [{
          $group: {
            _id: null,
            userCount: { $sum: { $cond: [{ $eq: [{ $ifNull: ["$role", "user"] }, "user"] }, 1, 0] } },
            operatorCount: { $sum: { $cond: [{ $eq: [{ $ifNull: ["$role", "user"] }, "operator"] }, 1, 0] } },
            pendingOperatorCount: {
              $sum: {
                $cond: [
                  { $and: [
                    { $eq: ["$accountType", "operator"] },
                    { $ne: ["$isVerified", true] },
                  ] },
                  1,
                  0,
                ],
              },
            },
          },
        }],
      },
    },
  ]).toArray();
  const [orderStats] = await getDB().collection("payments").aggregate([
    {
      $group: {
        _id: null,
        paidOrderCount: { $sum: { $cond: [{ $eq: ["$status", "VALID"] }, 1, 0] } },
        paidRevenue: { $sum: { $cond: [{ $eq: ["$status", "VALID"] }, { $ifNull: ["$amount", 0] }, 0] } },
      },
    },
  ]).toArray();
  const orderCount = await getDB().collection("orders").countDocuments({});
  const awaitingPaymentCount = await getDB().collection("orders").countDocuments({
    status: "pending",
    paymentStatus: "unpaid",
  });

  return {
    summary: overview.summary[0] || {
      batchCount: 0,
      availableListings: 0,
      availableStockKg: 0,
      districtCount: 0,
    },
    categories: overview.categories,
    upcomingBatches: overview.upcomingBatches.map(toBatchResponse),
    users: userStats?.totals?.[0] || {
      userCount: 0,
      operatorCount: 0,
      pendingOperatorCount: 0,
    },
    orders: {
      orderCount,
      awaitingPaymentCount,
      paidOrderCount: orderStats?.paidOrderCount || 0,
      paidRevenue: orderStats?.paidRevenue || 0,
    },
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

async function listUsers(query) {
  const page = parsePageValue(query.page, "page", 1, 10000);
  const limit = parsePageValue(query.limit, "limit", 20, 100);
  const role = typeof query.role === "string" ? query.role.trim() : "";
  const filter = ["user", "operator", "admin"].includes(role) ? { role } : {};
  const result = await findUsers(filter, (page - 1) * limit, limit);
  return {
    items: result.items.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      image: user.image ?? null,
      role: user.role || "user",
      accountType: user.accountType || "buyer",
      phone: user.phone ?? null,
      district: user.district ?? null,
      isVerified: user.isVerified === true,
      createdAt: user.createdAt,
    })),
    pagination: {
      page,
      limit,
      totalItems: result.totalItems,
      totalPages: Math.ceil(result.totalItems / limit),
    },
  };
}

async function verifyOperatorUser(userId, input) {
  if (typeof userId !== "string" || !userId.trim() || userId.length > 128) {
    throw createHttpError(400, "Invalid user ID");
  }
  if (!input || typeof input.isVerified !== "boolean") {
    throw createHttpError(400, "isVerified must be boolean");
  }
  const updated = await setUserVerification(userId, input.isVerified, new Date());
  if (!updated) {
    throw createHttpError(404, "Operator not found");
  }
  return { id: userId, isVerified: input.isVerified };
}

async function listAdminBatches(query) {
  const page = parsePageValue(query.page, "page", 1, 10000);
  const limit = parsePageValue(query.limit, "limit", 20, 100);
  const result = await findAdminBatches((page - 1) * limit, limit);
  return {
    items: result.items.map((batch) => ({
      id: batch._id.toString(),
      title: batch.title,
      operatorName: batch.operatorName ?? null,
      operatorEmail: batch.operatorEmail ?? null,
      cropName: batch.cropName,
      harvestDate: batch.harvestDate instanceof Date
        ? batch.harvestDate.toISOString().slice(0, 10)
        : batch.harvestDate,
      soldKg: Math.max(0, Number(batch.totalKg || 0) - Number(batch.availableKg || 0)),
      totalKg: batch.totalKg,
      status: batch.status,
    })),
    pagination: {
      page,
      limit,
      totalItems: result.totalItems,
      totalPages: Math.ceil(result.totalItems / limit),
    },
  };
}

async function listAdminPayments(query) {
  const page = parsePageValue(query.page, "page", 1, 10000);
  const limit = parsePageValue(query.limit, "limit", 20, 100);
  const status = typeof query.status === "string" ? query.status.toUpperCase() : "";
  const filter = ["VALID", "FAILED", "CANCELLED"].includes(status) ? { status } : {};
  const collection = getDB().collection("payments");
  const [items, totalItems] = await Promise.all([
    collection.find(filter, {
      projection: {
        tranId: 1,
        buyerId: 1,
        orderId: 1,
        amount: 1,
        currency: 1,
        status: 1,
        gatewayReference: 1,
        createdAt: 1,
      },
    }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    collection.countDocuments(filter),
  ]);

  const orderIds = items.map((payment) => payment.orderId).filter(Boolean);
  const orders = orderIds.length
    ? await getDB().collection("orders").find(
        { _id: { $in: orderIds } },
        { projection: { buyerName: 1, buyerId: 1, batchSnapshot: 1, deliveryAddress: 1 } },
      ).toArray()
    : [];
  const orderById = new Map(orders.map((order) => [order._id.toString(), order]));

  const buyerIds = [...new Set(items.map((payment) => payment.buyerId).filter(Boolean).map((id) => id.toString()))];
  const userCandidates = buyerIds.length
    ? await getDB().collection("user").find(
        { $expr: { $in: [{ $toString: "$_id" }, buyerIds] } },
        { projection: { email: 1, name: 1 } },
      ).toArray()
    : [];
  const userById = new Map(userCandidates.map((user) => [user._id.toString(), user]));

  return {
    items: items.map((payment) => {
      const order = orderById.get(payment.orderId?.toString());
      const buyer = userById.get(payment.buyerId?.toString());
      return {
        id: payment._id.toString(),
        tranId: payment.tranId,
        transactionId: payment.tranId,
        buyer: buyer?.name || order?.buyerName || "Buyer",
        buyerEmail: buyer?.email || null,
        operatorEmail: order?.batchSnapshot?.operatorEmail || null,
        cropName: order?.batchSnapshot?.cropName || null,
        amount: payment.amount,
        currency: payment.currency,
        cardType: payment.gatewayReference?.cardType || null,
        method: payment.gatewayReference?.cardType || null,
        status: payment.status,
        createdAt: payment.createdAt,
      };
    }),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
    },
  };
}

export {
  getAdminOverview,
  listPendingOperatorRequests,
  approveOperator,
  listUsers,
  verifyOperatorUser,
  listAdminBatches,
  listAdminPayments,
};
