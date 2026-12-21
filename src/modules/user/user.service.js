import { findUserById } from "./user.model.js";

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
    role: user.role || "user",
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export { getUserProfile };
