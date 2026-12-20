import { ObjectId } from "mongodb";
import { findCropById, findCrops } from "./crop.model.js";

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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toCropResponse(crop) {
  return {
    id: crop._id.toString(),
    name: crop.name,
    category: crop.category,
    image: crop.image ?? null,
  };
}

async function listCrops(filters) {
  const category = validateFilter(filters.category, "category", 80);
  const search = validateFilter(filters.q, "search", 100);
  const query = {};

  if (category) {
    query.category = {
      $regex: `^${escapeRegex(category)}$`,
      $options: "i",
    };
  }

  if (search) {
    const searchRegex = { $regex: escapeRegex(search), $options: "i" };
    query.$or = [{ name: searchRegex }, { category: searchRegex }];
  }

  const crops = await findCrops(query);
  return crops.map(toCropResponse);
}

async function getCropById(cropId) {
  if (!/^[\da-f]{24}$/i.test(cropId)) {
    throw createHttpError(400, "Invalid crop ID");
  }

  const crop = await findCropById(new ObjectId(cropId));
  if (!crop) {
    throw createHttpError(404, "Crop not found");
  }

  return toCropResponse(crop);
}

export { listCrops, getCropById };
