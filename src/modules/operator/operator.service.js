import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { toBatchResponse } from "../batch/batch.service.js";
import {
  deleteDraftOperatorBatch,
  findOperatorBatchById,
  findOperatorBatches,
  findOperatorOrders,
  insertOperatorBatch,
  updateOperatorBatch as persistOperatorBatchUpdate,
} from "./operator.model.js";
import { findBatchStatuses } from "../order/order.model.js";
import { toOrderResponse } from "../order/order.service.js";

const MAX_BATCH_KG = 1_000_000_000;
const MAX_PRICE = 1_000_000;
const MAX_DELIVERY_CHARGE = 1_000_000;
const MAX_BATCH_FIELDS = [
  "cropId",
  "title",
  "cropName",
  "category",
  "district",
  "harvestDate",
  "pricePerKg",
  "availableKg",
  "description",
  "farmName",
  "minOrderKg",
  "deliveryCharge",
  "image",
];
const PATCH_FIELDS = [
  "title",
  "cropName",
  "category",
  "district",
  "harvestDate",
  "pricePerKg",
  "description",
  "farmName",
  "minOrderKg",
  "deliveryCharge",
  "image",
  "totalKg",
  "status",
];
const statusTransitions = {
  open: ["dispatched", "cancelled"],
  dispatched: ["delivered"],
  delivered: [],
  cancelled: [],
};

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function requireObject(input, message) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw createHttpError(400, message);
  }
}

function rejectUnknownFields(input, allowedFields) {
  const allowed = new Set(allowedFields);
  if (Object.keys(input).some((field) => !allowed.has(field))) {
    throw createHttpError(400, "Request contains unsupported fields");
  }
}

function requiredText(value, field, maximumLength) {
  if (typeof value !== "string") {
    throw createHttpError(400, `Invalid ${field}`);
  }

  const normalized = value.trim();
  if (!normalized || normalized.length > maximumLength) {
    throw createHttpError(400, `Invalid ${field}`);
  }

  return normalized;
}

function parseHarvestDate(value) {
  const dateText = requiredText(value, "harvest date", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
    throw createHttpError(400, "Invalid harvest date");
  }

  const date = new Date(`${dateText}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dateText) {
    throw createHttpError(400, "Invalid harvest date");
  }
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (date <= today) {
    throw createHttpError(400, "Harvest date must be in the future");
  }

  return date;
}

function parseInteger(value, field, minimum, maximum) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw createHttpError(400, `Invalid ${field}`);
  }

  return value;
}

function parseImage(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || value.trim().length > 2048) {
    throw createHttpError(400, "Invalid image URL");
  }

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw createHttpError(400, "Invalid image URL");
  }

  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw createHttpError(400, "Invalid image URL");
  }

  return url.toString();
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

function validateOperator(operator) {
  if (
    !operator ||
    typeof operator.id !== "string" ||
    !operator.id ||
    typeof operator.name !== "string" ||
    !operator.name.trim()
  ) {
    throw createHttpError(500, "Operator profile is incomplete");
  }

  return {
    cropId: input.cropId ? new ObjectId(input.cropId) : null,
    id: operator.id,
    name: operator.name.trim().slice(0, 120),
  };
}

function parseCreateBatch(input, operator) {
  requireObject(input, "Invalid batch details");
  rejectUnknownFields(input, MAX_BATCH_FIELDS);
  const owner = validateOperator(operator);
  const availableKg = parseInteger(input.availableKg, "available quantity", 1, MAX_BATCH_KG);
  const minOrderKg = input.minOrderKg === undefined
    ? 1
    : parseInteger(input.minOrderKg, "minimum order quantity", 1, availableKg);
  const now = new Date();

  return {
    title: requiredText(input.title, "title", 160),
    cropName: requiredText(input.cropName, "crop name", 120),
    category: requiredText(input.category, "category", 80),
    district: requiredText(input.district, "district", 80),
    harvestDate: parseHarvestDate(input.harvestDate),
    pricePerKg: parseInteger(input.pricePerKg, "price per kg", 1, MAX_PRICE),
    availableKg,
    totalKg: availableKg,
    minOrderKg,
    deliveryCharge: input.deliveryCharge === undefined
      ? 0
      : parseInteger(input.deliveryCharge, "delivery charge", 0, MAX_DELIVERY_CHARGE),
    farmName: input.farmName === undefined
      ? owner.name
      : requiredText(input.farmName, "farm name", 120),
    operatorName: owner.name,
    operatorId: owner.id,
    status: "open",
    image: parseImage(input.image),
    description: requiredText(input.description, "description", 2000),
    createdAt: now,
    updatedAt: now,
  };
}

function parseBatchUpdates(input, batch) {
  requireObject(input, "Invalid batch updates");
  rejectUnknownFields(input, PATCH_FIELDS);
  if (Object.keys(input).length === 0) {
    throw createHttpError(400, "At least one batch field is required");
  }

  const updates = {};
  if (input.title !== undefined) updates.title = requiredText(input.title, "title", 160);
  if (input.cropName !== undefined) updates.cropName = requiredText(input.cropName, "crop name", 120);
  if (input.category !== undefined) updates.category = requiredText(input.category, "category", 80);
  if (input.district !== undefined) updates.district = requiredText(input.district, "district", 80);
  if (input.harvestDate !== undefined) updates.harvestDate = parseHarvestDate(input.harvestDate);
  if (input.pricePerKg !== undefined) {
    updates.pricePerKg = parseInteger(input.pricePerKg, "price per kg", 1, MAX_PRICE);
  }
  if (input.description !== undefined) {
    updates.description = requiredText(input.description, "description", 2000);
  }
  if (input.farmName !== undefined) updates.farmName = requiredText(input.farmName, "farm name", 120);
  if (input.minOrderKg !== undefined) {
    updates.minOrderKg = parseInteger(input.minOrderKg, "minimum order quantity", 1, batch.availableKg);
  }
  if (input.deliveryCharge !== undefined) {
    updates.deliveryCharge = parseInteger(
      input.deliveryCharge,
      "delivery charge",
      0,
      MAX_DELIVERY_CHARGE,
    );
  }
  if (input.image !== undefined) updates.image = parseImage(input.image);
  if (input.totalKg !== undefined) {
    const soldKg = Math.max(
      0,
      Number(batch.totalKg || 0) - Number(batch.availableKg || 0),
    );
    const totalKg = parseInteger(input.totalKg, "total quantity", soldKg || 1, MAX_BATCH_KG);
    updates.totalKg = totalKg;
    updates.availableKg = totalKg - soldKg;
  }

  if (input.status !== undefined) {
    if (!Object.hasOwn(statusTransitions, input.status)) {
      throw createHttpError(400, "Invalid batch status");
    }
    const allowedTransitions = statusTransitions[batch.status] || [];
    if (input.status !== batch.status && !allowedTransitions.includes(input.status)) {
      throw createHttpError(409, "Batch status transition is not allowed");
    }
    updates.status = input.status;
  }

  updates.updatedAt = new Date();
  return updates;
}

async function listOperatorBatches(operatorId, query) {
  if (typeof operatorId !== "string" || !operatorId) {
    throw createHttpError(401, "Unauthorized");
  }

  const page = parsePageValue(query.page, "page", 1, 10000);
  const limit = parsePageValue(query.limit, "limit", 20, 100);
  const result = await findOperatorBatches(operatorId, (page - 1) * limit, limit);

  return {
    items: result.items.map(toBatchResponse),
    pagination: {
      page,
      limit,
      totalItems: result.totalItems,
      totalPages: Math.ceil(result.totalItems / limit),
    },
  };
}

async function listOperatorOrders(operatorId, query) {
  if (typeof operatorId !== "string" || !operatorId) {
    throw createHttpError(401, "Unauthorized");
  }

  const page = parsePageValue(query.page, "page", 1, 10000);
  const limit = parsePageValue(query.limit, "limit", 20, 100);
  let batchId;

  if (query.batchId !== undefined) {
    if (typeof query.batchId !== "string" || !/^[\da-f]{24}$/i.test(query.batchId)) {
      throw createHttpError(400, "Invalid batch ID");
    }

    batchId = new ObjectId(query.batchId);
    const batch = await findOperatorBatchById(batchId, operatorId);
    if (!batch) {
      throw createHttpError(404, "Batch not found");
    }
  }

  const result = await findOperatorOrders(
    operatorId,
    batchId,
    (page - 1) * limit,
    limit,
  );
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

async function getOperatorBatch(operatorId, batchId) {
  if (typeof operatorId !== "string" || !operatorId) {
    throw createHttpError(401, "Unauthorized");
  }
  if (typeof batchId !== "string" || !/^[\da-f]{24}$/i.test(batchId)) {
    throw createHttpError(400, "Invalid batch ID");
  }

  const batch = await findOperatorBatchById(new ObjectId(batchId), operatorId);
  if (!batch) {
    throw createHttpError(404, "Batch not found");
  }

  return toBatchResponse(batch);
}

async function createOperatorBatch(operator, input) {
  if (input?.cropId !== undefined) {
    if (typeof input.cropId !== "string" || !/^[\da-f]{24}$/i.test(input.cropId)) {
      throw createHttpError(400, "Invalid crop ID");
    }
    const crop = await getDB().collection("crops").findOne({
      _id: new ObjectId(input.cropId),
      isActive: { $ne: false },
    });
    if (!crop) {
      throw createHttpError(400, "Crop is inactive or does not exist");
    }
    input = {
      ...input,
      cropName: crop.name,
      category: crop.category,
    };
  }
  const batch = parseCreateBatch(input, operator);
  const inserted = await insertOperatorBatch(batch);
  return toBatchResponse(inserted);
}

async function updateOperatorBatch(operatorId, batchId, input) {
  if (typeof operatorId !== "string" || !operatorId) {
    throw createHttpError(401, "Unauthorized");
  }
  if (typeof batchId !== "string" || !/^[\da-f]{24}$/i.test(batchId)) {
    throw createHttpError(400, "Invalid batch ID");
  }

  const objectId = new ObjectId(batchId);
  const batch = await findOperatorBatchById(objectId, operatorId);
  if (!batch) {
    throw createHttpError(404, "Batch not found");
  }

  const updates = parseBatchUpdates(input, batch);
  const updated = await persistOperatorBatchUpdate(
    objectId,
    operatorId,
    batch.status,
    updates,
  );
  if (!updated) {
    const currentBatch = await findOperatorBatchById(objectId, operatorId);
    if (!currentBatch) {
      throw createHttpError(404, "Batch not found");
    }

    if (updates.status === "dispatched") {
      await getDB().collection("orders").updateMany(
        { batchId: objectId, status: "confirmed" },
        { $set: { status: "dispatched", updatedAt: updates.updatedAt } },
      );
    } else if (updates.status === "delivered") {
      await getDB().collection("orders").updateMany(
        { batchId: objectId, status: "dispatched" },
        { $set: { status: "delivered", updatedAt: updates.updatedAt } },
      );
    } else if (updates.status === "cancelled") {
      await getDB().collection("orders").updateMany(
        { batchId: objectId, status: "confirmed" },
        {
          $set: {
            status: "cancelled",
            paymentStatus: "refund_pending",
            updatedAt: updates.updatedAt,
          },
        },
      );
    }
    throw createHttpError(409, "Batch changed; refresh and try again");
  }

  return getOperatorBatch(operatorId, batchId);
}

async function removeOperatorDraft(operatorId, batchId) {
  if (typeof operatorId !== "string" || !operatorId) {
    throw createHttpError(401, "Unauthorized");
  }
  if (typeof batchId !== "string" || !/^[\da-f]{24}$/i.test(batchId)) {
    throw createHttpError(400, "Invalid batch ID");
  }

  const objectId = new ObjectId(batchId);
  const batch = await findOperatorBatchById(objectId, operatorId);
  if (!batch) {
    throw createHttpError(404, "Batch not found");
  }
  if (batch.status !== "open") {
    throw createHttpError(409, "Only open batches can be deleted");
  }

  const confirmedOrder = await getDB().collection("orders").findOne({
    batchId: objectId,
    status: "confirmed",
  });
  if (confirmedOrder) {
    throw createHttpError(409, "A batch with confirmed orders cannot be deleted");
  }

  const deleted = await deleteDraftOperatorBatch(objectId, operatorId);
  if (!deleted) {
    const currentBatch = await findOperatorBatchById(objectId, operatorId);
    if (!currentBatch) {
      throw createHttpError(404, "Batch not found");
    }
    throw createHttpError(409, "Batch changed; refresh and try again");
  }

  return { id: batchId };
}

async function getOperatorStats(operatorId) {
  if (typeof operatorId !== "string" || !operatorId) {
    throw createHttpError(401, "Unauthorized");
  }

  const batches = await getDB().collection("batches").find(
    { operatorId },
    { projection: { _id: 1, status: 1, totalKg: 1, availableKg: 1 } },
  ).toArray();
  const batchIds = batches.map((batch) => batch._id);
  const paidOrders = batchIds.length
    ? await getDB().collection("orders").find(
        { batchId: { $in: batchIds }, paymentStatus: "paid" },
        { projection: { quantityKg: 1, total: 1 } },
      ).toArray()
    : [];
  const openBatches = batches.filter((batch) => batch.status === "open").length;
  const totalKgSold = paidOrders.reduce(
    (sum, order) => sum + Number(order.quantityKg || 0),
    0,
  );
  const totalRevenue = paidOrders.reduce(
    (sum, order) => sum + Number(order.total || 0),
    0,
  );

  return {
    totalBatches: batches.length,
    openBatches,
    totalKgSold,
    totalRevenue,
  };
}

export {
  listOperatorBatches,
  listOperatorOrders,
  getOperatorBatch,
  createOperatorBatch,
  updateOperatorBatch,
  removeOperatorDraft,
  getOperatorStats,
};
