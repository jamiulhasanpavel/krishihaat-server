import { getDB } from "../../config/db.js";

async function findUserById(userId) {
  return getDB().collection("user").findOne(
    { _id: userId },
    {
      projection: {
        name: 1,
        email: 1,
        emailVerified: 1,
        image: 1,
        accountType: 1,
        role: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    },
  );
}

export { findUserById };
