import { getDB } from "../../config/db.js";
import { mongoIdCandidates } from "../../utils/mongoId.js";

async function getAdminOverviewData(startOfToday) {
  const [overview] = await getDB().collection("batches").aggregate([
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              batchCount: { $sum: 1 },
              availableListings: {
                $sum: {
                  $cond: [
                    { $and: [{ $eq: ["$status", "open"] }, { $gt: ["$availableKg", 0] }] },
                    1,
                    0,
                  ],
                },
              },
              availableStockKg: {
                $sum: {
                  $cond: [
                    { $eq: ["$status", "open"] },
                    { $ifNull: ["$availableKg", 0] },
                    0,
                  ],
                },
              },
              districts: { $addToSet: "$district" },
            },
          },
          {
            $project: {
              _id: 0,
              batchCount: 1,
              availableListings: 1,
              availableStockKg: 1,
              districtCount: { $size: "$districts" },
            },
          },
        ],
        categories: [
          { $match: { category: { $type: "string", $ne: "" } } },
          { $group: { _id: "$category", count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $project: { _id: 0, category: "$_id", count: 1 } },
        ],
        upcomingBatches: [
          {
            $addFields: {
              normalizedHarvestDate: {
                $convert: {
                  input: "$harvestDate",
                  to: "date",
                  onError: null,
                  onNull: null,
                },
              },
            },
          },
          { $match: { status: "open", normalizedHarvestDate: { $gte: startOfToday } } },
          { $sort: { normalizedHarvestDate: 1, _id: 1 } },
          { $limit: 6 },
          {
            $project: {
              _id: 1,
              title: 1,
              cropName: 1,
              category: 1,
              district: 1,
              harvestDate: 1,
              pricePerKg: 1,
              availableKg: 1,
              totalKg: 1,
              minOrderKg: 1,
              deliveryCharge: 1,
              farmName: 1,
              operatorName: 1,
              status: 1,
              image: 1,
              description: 1,
            },
          },
        ],
      },
    },
  ]).toArray();

  return {
    ...(overview || { summary: [], categories: [], upcomingBatches: [] }),
  };
}

async function findPendingOperators(skip, limit) {
  const collection = getDB().collection("user");
  const filter = {
    accountType: "operator",
    role: { $in: ["user", null] },
    isVerified: { $ne: true },
  };
  const projection = {
    name: 1,
    email: 1,
    phone: 1,
    district: 1,
    createdAt: 1,
  };
  const [items, totalItems] = await Promise.all([
    collection
      .find(filter, { projection })
      .sort({ createdAt: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return { items, totalItems };
}

async function approveOperatorRequest(userId, updatedAt) {
  const result = await getDB().collection("user").updateOne(
    {
      _id: { $in: mongoIdCandidates(userId) },
      accountType: "operator",
      role: { $in: ["user", null] },
    },
    { $set: { role: "operator", isVerified: true, updatedAt } },
  );

  return result.modifiedCount === 1;
}

async function findUsers(filter, skip, limit) {
  const collection = getDB().collection("user");
  const [items, totalItems] = await Promise.all([
    collection.find(filter, {
      projection: {
        name: 1,
        email: 1,
        image: 1,
        role: 1,
        accountType: 1,
        phone: 1,
        district: 1,
        isVerified: 1,
        createdAt: 1,
      },
    }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).toArray(),
    collection.countDocuments(filter),
  ]);
  return { items, totalItems };
}

async function setUserVerification(userId, isVerified, updatedAt) {
  const candidates = mongoIdCandidates(userId);
  const result = await getDB().collection("user").updateOne(
    {
      _id: { $in: candidates },
      accountType: "operator",
    },
    {
      $set: {
        isVerified,
        role: isVerified ? "operator" : "user",
        updatedAt,
      },
    },
  );
  return result.matchedCount === 1;
}

async function findAdminBatches(skip, limit) {
  const collection = getDB().collection("batches");
  const [items, totalItems] = await Promise.all([
    collection.find({}, {
      projection: {
        title: 1,
        cropName: 1,
        operatorName: 1,
        operatorEmail: 1,
        harvestDate: 1,
        totalKg: 1,
        availableKg: 1,
        status: 1,
      },
    }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).toArray(),
    collection.countDocuments({}),
  ]);
  return { items, totalItems };
}

async function findAdminPayments(skip, limit) {
  const collection = getDB().collection("payments");
  const [items, totalItems] = await Promise.all([
    collection.find({}, {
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
    }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).toArray(),
    collection.countDocuments({}),
  ]);
  return { items, totalItems };
}

export {
  getAdminOverviewData,
  findPendingOperators,
  approveOperatorRequest,
  findUsers,
  setUserVerification,
  findAdminBatches,
  findAdminPayments,
};
