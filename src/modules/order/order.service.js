import { ObjectId } from "mongodb";
import { getMongoClient } from "../../config/db.js";
import generateTranId from "../../utils/generateTranId.js";
import {
  findBatchForOrder,
  findBatchStatuses,
  findOrderByIdForBuyer,
  findOrdersByBuyer,
  insertOrder,
} from "./order.model.js";

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function requiredString(value, field, minLength, maxLength) {
  if (typeof value !== "string") {
    throw createHttpError(400, `Invalid ${field}`);
  }

  const normalized = value.trim();
  if (normalized.length < minLength || normalized.length > maxLength) {
    throw createHttpError(400, `Invalid ${field}`);
  }

  return normalized;
}

function optionalNote(value) {
  if (value === undefined || value === "") {
    return "";
  }

  return requiredString(value, "note", 1, 500);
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

function toOrderResponse(order) {
  const batchSnapshot = {
    ...order.batchSnapshot,
    harvestDate: order.batchSnapshot.harvestDate instanceof Date
      ? order.batchSnapshot.harvestDate.toISOString().slice(0, 10)
      : order.batchSnapshot.harvestDate,
  };

  return {
    id: order._id.toString(),
    tranId: order.tranId || null,
    batchId: order.batchId.toString(),
    batch: batchSnapshot,
    quantityKg: order.quantityKg,
    unitPrice: order.unitPrice,
    subtotal: order.subtotal,
    deliveryCharge: order.deliveryCharge,
    total: order.total,
    buyerName: order.buyerName,
    phone: order.phone,
    deliveryAddress: order.deliveryAddress,
    note: order.note,
    status: order.status,
    paymentStatus: order.paymentStatus,
    batchStatus: order.batchStatus ?? null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function validateBatchPricing(batch) {
  if (
    typeof batch.pricePerKg !== "number" ||
    !Number.isFinite(batch.pricePerKg) ||
    batch.pricePerKg <= 0 ||
    typeof batch.deliveryCharge !== "number" ||
    !Number.isFinite(batch.deliveryCharge) ||
    batch.deliveryCharge < 0
  ) {
    throw createHttpError(500, "Batch pricing is invalid");
  }
}

async function createOrder(buyerId, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw createHttpError(400, "Invalid order details");
  }

  if (typeof input.batchId !== "string" || !/^[\da-f]{24}$/i.test(input.batchId)) {
    throw createHttpError(400, "Invalid batch ID");
  }

  if (!Number.isSafeInteger(input.quantityKg) || input.quantityKg < 1) {
    throw createHttpError(400, "Quantity must be a positive whole number");
  }

  const buyerName = requiredString(input.buyerName, "buyer name", 1, 120);
  const phone = requiredString(input.phone, "phone", 7, 32);
  const phoneDigits = phone.replace(/\D/g, "");
  if (!/^\+?[\d\s().-]+$/.test(phone) || phoneDigits.length < 7 || phoneDigits.length > 15) {
    throw createHttpError(400, "Invalid phone");
  }

  const deliveryAddress = requiredString(input.deliveryAddress, "delivery address", 5, 500);
  const note = optionalNote(input.note);
  const batchId = new ObjectId(input.batchId);
  const session = getMongoClient().startSession();
  let createdOrder;

  try {
    await session.withTransaction(async () => {
      const batch = await findBatchForOrder(batchId, session);
      if (!batch) {
        throw createHttpError(404, "Batch not found");
      }
      if (batch.status !== "open") {
        throw createHttpError(409, "Batch is not accepting orders");
      }
      const harvestDate = batch.harvestDate instanceof Date
        ? batch.harvestDate
        : new Date(`${batch.harvestDate}T00:00:00.000Z`);
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      if (!Number.isFinite(harvestDate.getTime()) || harvestDate < today) {
        throw createHttpError(409, "The harvest date has passed");
      }
      if (
        !Number.isSafeInteger(batch.minOrderKg) ||
        batch.minOrderKg < 1 ||
        !Number.isSafeInteger(batch.availableKg) ||
        batch.availableKg < 0
      ) {
        throw createHttpError(500, "Batch inventory is invalid");
      }
      if (input.quantityKg < batch.minOrderKg) {
        throw createHttpError(400, `Minimum order is ${batch.minOrderKg} kg`);
      }
      if (input.quantityKg > batch.availableKg) {
        throw createHttpError(409, "Requested quantity is not available");
      }

      validateBatchPricing(batch);
      const updatedAt = new Date();

      const subtotal = input.quantityKg * batch.pricePerKg;
      const total = subtotal + batch.deliveryCharge;
      if (!Number.isFinite(subtotal) || !Number.isFinite(total)) {
        throw createHttpError(500, "Order total is invalid");
      }

      const order = await insertOrder(
        {
          buyerId,
          batchId,
          batchSnapshot: {
            title: batch.title,
            cropName: batch.cropName,
            category: batch.category,
            district: batch.district,
            harvestDate: batch.harvestDate,
            farmName: batch.farmName,
            operatorId: batch.operatorId,
            operatorEmail: batch.operatorEmail,
          },
          quantityKg: input.quantityKg,
          unitPrice: batch.pricePerKg,
          subtotal,
          deliveryCharge: batch.deliveryCharge,
          total,
          buyerName,
          phone,
          deliveryAddress,
          note,
          tranId: generateTranId(),
          status: "pending",
          paymentStatus: "unpaid",
          createdAt: updatedAt,
          updatedAt,
        },
        session,
      );

      createdOrder = toOrderResponse(order);
    });
  } finally {
    await session.endSession();
  }

  return createdOrder;
}

async function listBuyerOrders(buyerId, query) {
  const page = parsePageValue(query.page, "page", 1, 10000);
  const limit = parsePageValue(query.limit, "limit", 20, 100);
  const result = await findOrdersByBuyer(buyerId, (page - 1) * limit, limit);
  const batchStatuses = await findBatchStatuses(
    result.items.map((order) => order.batchId),
  );
  const statusByBatchId = new Map(
    batchStatuses.map((batch) => [batch._id.toString(), batch.status]),
  );

  return {
    items: result.items.map((order) => toOrderResponse({
      ...order,
      batchStatus: statusByBatchId.get(order.batchId.toString()) || null,
    })),
    pagination: {
      page,
      limit,
      totalItems: result.totalItems,
      totalPages: Math.ceil(result.totalItems / limit),
    },
  };
}

async function getBuyerOrderById(orderId, buyerId) {
  if (!/^[\da-f]{24}$/i.test(orderId)) {
    throw createHttpError(400, "Invalid order ID");
  }

  const order = await findOrderByIdForBuyer(new ObjectId(orderId), buyerId);
  if (!order) {
    throw createHttpError(404, "Order not found");
  }

  const [batchStatus] = await findBatchStatuses([order.batchId]);
  return toOrderResponse({
    ...order,
    batchStatus: batchStatus?.status || null,
  });
}

export { createOrder, listBuyerOrders, getBuyerOrderById, toOrderResponse };
