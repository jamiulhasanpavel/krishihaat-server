import { findUserById } from "./user.model.js";
import { updateUserById } from "./user.model.js";

async function getUserProfile(userId) {
  const user = await findUserById(userId);
  if (!user) {
    return null;
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    image: user.image ?? null,
    accountType: user.accountType || "buyer",
    phone: user.phone ?? null,
    district: user.district ?? null,
    address: user.address ?? null,
    farmName: user.farmName ?? null,
    isVerified: user.isVerified === true,
    role: user.role || "user",
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function requiredText(value, field, maxLength) {
  if (typeof value !== "string") {
    throw createHttpError(400, `Invalid ${field}`);
  }
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) {
    throw createHttpError(400, `Invalid ${field}`);
  }
  return normalized;
}

async function updateUserProfile(user, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw createHttpError(400, "Invalid profile details");
  }

  const allowedFields = new Set(["name", "image", "phone", "district", "address", "farmName"]);
  if (Object.keys(input).some((field) => !allowedFields.has(field))) {
    throw createHttpError(400, "Profile contains unsupported fields");
  }

  const updates = {
    name: requiredText(input.name, "name", 120),
    phone: requiredText(input.phone, "phone", 32),
    district: requiredText(input.district, "district", 80),
    address: requiredText(input.address, "address", 500),
    updatedAt: new Date(),
  };

  if (input.image === "" || input.image === null) {
    updates.image = null;
  } else {
    const image = requiredText(input.image, "photo URL", 2048);
    let url;
    try {
      url = new URL(image);
    } catch {
      throw createHttpError(400, "Photo must be a valid HTTPS URL");
    }
    if (url.protocol !== "https:" || url.username || url.password) {
      throw createHttpError(400, "Photo must be a valid HTTPS URL");
    }
    updates.image = url.toString();
  }

  if (user.accountType === "operator") {
    updates.farmName = requiredText(input.farmName, "farm name", 120);
  } else if (input.farmName !== undefined) {
    throw createHttpError(400, "Farm name is only available to operators");
  }

  const updated = await updateUserById(user.id, updates);
  if (!updated) {
    throw createHttpError(404, "User profile not found");
  }

  return getUserProfile(user.id);
}

export { getUserProfile, updateUserProfile };
