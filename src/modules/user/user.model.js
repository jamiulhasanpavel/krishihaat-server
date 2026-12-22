import { getDB } from "../../config/db.js";
import { mongoIdCandidates } from "../../utils/mongoId.js";

async function findUserById(userId) {
  return getDB().collection("user").findOne(
    { _id: { $in: mongoIdCandidates(userId) } },
    {
      projection: {
        name: 1,
        email: 1,
        emailVerified: 1,
        image: 1,
        accountType: 1,
        phone: 1,
        district: 1,
        address: 1,
        farmName: 1,
        isVerified: 1,
        role: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    },
  );
}

async function updateUserById(userId, updates) {
  const result = await getDB().collection("user").updateOne(
    { _id: { $in: mongoIdCandidates(userId) } },
    { $set: updates },
  );
  return result.matchedCount === 1;
}

async function findUsers(filter, skip, limit) {
  const collection = getDB().collection("user");
  const [items, totalItems] = await Promise.all([
    collection.find(filter, {
      projection: {
        name: 1,
        email: 1,
        image: 1,
        accountType: 1,
        role: 1,
        district: 1,
        phone: 1,
        isVerified: 1,
        createdAt: 1,
      },
    }).sort({ createdAt: -1, _id: 1 }).skip(skip).limit(limit).toArray(),
    collection.countDocuments(filter),
  ]);
  return { items, totalItems };
}

async function updateOperatorVerification(userId, isVerified, updatedAt) {
  const role = isVerified ? "operator" : "user";
  const result = await getDB().collection("user").updateOne(
    { _id: { $in: mongoIdCandidates(userId) }, accountType: "operator" },
    { $set: { role, isVerified, updatedAt } },
  );
  return result.matchedCount === 1;
}

export { findUserById, updateUserById, findUsers, updateOperatorVerification };
