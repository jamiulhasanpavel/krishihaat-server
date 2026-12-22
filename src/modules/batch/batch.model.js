import { getDB } from "../../config/db.js";

const batchProjection = {
  cropId: 1,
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
};

async function findBatches(filter, sort, skip, limit) {
  const collection = getDB().collection("batches");
  const [items, totalItems] = await Promise.all([
    collection
      .find(filter, { projection: batchProjection })
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return { items, totalItems };
}

async function findBatchById(id) {
  return getDB()
    .collection("batches")
    .findOne({ _id: id }, { projection: batchProjection });
}

export { findBatches, findBatchById };
