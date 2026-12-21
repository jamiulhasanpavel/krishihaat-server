import { ObjectId } from "mongodb";
import {
  deleteCrop as deleteCropRecord,
  findCropById,
  findCrops,
  insertCrop,
  updateCrop as updateCropRecord,
} from "./crop.model.js";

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

function parseCropFields(input, partial = false) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw createHttpError(400, "Invalid crop details");
  }

  const allowedFields = new Set(["name", "category", "image"]);
  if (Object.keys(input).some((field) => !allowedFields.has(field))) {
    throw createHttpError(400, "Request contains unsupported fields");
  }

  const fields = {};
  for (const field of ["name", "category"]) {
    if (input[field] !== undefined || !partial) {
      if (typeof input[field] !== "string") {
        throw createHttpError(400, `Invalid crop ${field}`);
      }

      const value = input[field].trim();
      const maximum = field === "name" ? 120 : 80;
      if (!value || value.length > maximum) {
        throw createHttpError(400, `Invalid crop ${field}`);
      }
      fields[field] = value;
    }
  }

  if (input.image !== undefined || !partial) {
    if (input.image === null || input.image === "") {
      fields.image = null;
    } else {
      if (typeof input.image !== "string" || input.image.trim().length > 2048) {
        throw createHttpError(400, "Invalid crop image URL");
      }

      let url;
      try {
        url = new URL(input.image.trim());
      } catch {
        throw createHttpError(400, "Invalid crop image URL");
      }
      if (
        url.protocol !== "https:" ||
        url.hostname !== "images.unsplash.com" ||
        url.username ||
        url.password
      ) {
        throw createHttpError(400, "Invalid crop image URL");
      }
      fields.image = url.toString();
    }
  }

  if (partial && Object.keys(fields).length === 0) {
    throw createHttpError(400, "At least one crop field is required");
  }

  return fields;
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

async function createCrop(input) {
  const now = new Date();
  const crop = await insertCrop({
    ...parseCropFields(input),
    createdAt: now,
    updatedAt: now,
  });
  return toCropResponse(crop);
}

async function updateCrop(cropId, input) {
  if (typeof cropId !== "string" || !/^[\da-f]{24}$/i.test(cropId)) {
    throw createHttpError(400, "Invalid crop ID");
  }

  const id = new ObjectId(cropId);
  const currentCrop = await findCropById(id);
  if (!currentCrop) {
    throw createHttpError(404, "Crop not found");
  }

  const updated = await updateCropRecord(id, {
    ...parseCropFields(input, true),
    updatedAt: new Date(),
  });
  if (!updated) {
    throw createHttpError(404, "Crop not found");
  }

  return toCropResponse(await findCropById(id));
}

async function removeCrop(cropId) {
  if (typeof cropId !== "string" || !/^[\da-f]{24}$/i.test(cropId)) {
    throw createHttpError(400, "Invalid crop ID");
  }

  const id = new ObjectId(cropId);
  const deleted = await deleteCropRecord(id);
  if (!deleted) {
    throw createHttpError(404, "Crop not found");
  }

  return { id: cropId };
}

export { listCrops, getCropById, createCrop, updateCrop, removeCrop };
