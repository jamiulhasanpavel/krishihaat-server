import { ObjectId } from "mongodb";
import { findBatchById, findBatches } from "./batch.model.js";

const sortOptions = {
  "harvest-asc": { harvestDate: 1, _id: 1 },
  "harvest-desc": { harvestDate: -1, _id: 1 },
  "price-asc": { pricePerKg: 1, _id: 1 },
  "price-desc": { pricePerKg: -1, _id: 1 },
};

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateFilter(value, field, maxLength) {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw createHttpError(400, `Invalid ${field} filter`);
  }

  return value.trim();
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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toBatchResponse(batch) {
  return {
    id: batch._id.toString(),
    cropId: batch.cropId?.toString() || null,
    title: batch.title,
    cropName: batch.cropName,
    category: batch.category,
    district: batch.district,
    harvestDate: batch.harvestDate instanceof Date
      ? batch.harvestDate.toISOString().slice(0, 10)
      : batch.harvestDate,
    pricePerKg: batch.pricePerKg,
    availableKg: batch.availableKg,
    totalKg: batch.totalKg,
    minOrderKg: batch.minOrderKg,
    deliveryCharge: batch.deliveryCharge,
    farmName: batch.farmName,
    operatorName: batch.operatorName,
    status: batch.status,
    image: batch.image ?? null,
    description: batch.description ?? null,
  };
}

async function listBatches(filters) {
  const search = validateFilter(filters.q, "search", 120);
  const category = validateFilter(filters.category, "category", 80);
  const district = validateFilter(filters.district, "district", 80);
  const page = parsePageValue(filters.page, "page", 1, 10000);
  const limit = parsePageValue(filters.limit, "limit", 9, 100);
  const sortBy = filters.sortBy === undefined ? "harvest-asc" : filters.sortBy;
  const sort = typeof sortBy === "string" &&
    Object.prototype.hasOwnProperty.call(sortOptions, sortBy)
    ? sortOptions[sortBy]
    : undefined;

  if (!sort) {
    throw createHttpError(400, "Invalid sort order");
  }

  const filter = { status: "open" };
  if (filters.availableOnly === "true") {
    filter.availableKg = { $gt: 0 };
  }
  if (category) {
    filter.category = {
      $regex: `^${escapeRegex(category)}$`,
      $options: "i",
    };
  }
  if (district) {
    filter.district = {
      $regex: `^${escapeRegex(district)}$`,
      $options: "i",
    };
  }
  if (search) {
    const searchRegex = { $regex: escapeRegex(search), $options: "i" };
    filter.$or = [
      { title: searchRegex },
      { cropName: searchRegex },
      { farmName: searchRegex },
      { district: searchRegex },
    ];
  }

  const result = await findBatches(filter, sort, (page - 1) * limit, limit);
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

async function getBatchById(batchId) {
  if (!/^[\da-f]{24}$/i.test(batchId)) {
    throw createHttpError(400, "Invalid batch ID");
  }

  const batch = await findBatchById(new ObjectId(batchId));
  if (!batch) {
    throw createHttpError(404, "Batch not found");
  }

  return toBatchResponse(batch);
}

export { listBatches, getBatchById, toBatchResponse };
