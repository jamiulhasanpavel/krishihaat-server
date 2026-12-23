import { getDB } from "../../config/db.js";

const operatorBatchProjection = {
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
  operatorId: 1,
  status: 1,
  image: 1,
  description: 1,
  createdAt: 1,
  updatedAt: 1,
};

const operatorOrderProjection = {
  batchId: 1,
  batchSnapshot: 1,
  quantityKg: 1,
  unitPrice: 1,
  subtotal: 1,
  deliveryCharge: 1,
  total: 1,
  buyerName: 1,
  phone: 1,
  deliveryAddress: 1,
  note: 1,
  status: 1,
  paymentStatus: 1,
  createdAt: 1,
  updatedAt: 1,
};

async function findOperatorBatches(operatorId, skip, limit) {
  const collection = getDB().collection("batches");
  const filter = { operatorId };
  const [items, totalItems] = await Promise.all([
    collection
      .find(filter, { projection: operatorBatchProjection })
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return { items, totalItems };
}

async function findOperatorOrders(operatorId, batchId, skip, limit) {
  const batchFilter = { operatorId };
  if (batchId) {
    batchFilter._id = batchId;
  }

  const batches = await getDB()
    .collection("batches")
    .find(batchFilter, { projection: { _id: 1 } })
    .toArray();
  if (batches.length === 0) {
    return { items: [], totalItems: 0 };
  }

  const filter = { batchId: { $in: batches.map((batch) => batch._id) } };
  const collection = getDB().collection("orders");
  const [items, totalItems] = await Promise.all([
    collection
      .find(filter, { projection: operatorOrderProjection })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return { items, totalItems };
}

async function findOperatorBatchById(batchId, operatorId) {
  return getDB().collection("batches").findOne(
    { _id: batchId, operatorId },
    { projection: operatorBatchProjection },
  );
}

async function insertOperatorBatch(batch) {
  const result = await getDB().collection("batches").insertOne(batch);
  return { ...batch, _id: result.insertedId };
}

async function updateOperatorBatch(batchId, operatorId, currentStatus, updates) {
  const result = await getDB().collection("batches").updateOne(
    { _id: batchId, operatorId, status: currentStatus },
    { $set: updates },
  );

  return result.matchedCount === 1;
}

async function deleteDraftOperatorBatch(batchId, operatorId) {
  const result = await getDB().collection("batches").deleteOne({
    _id: batchId,
    operatorId,
    status: "open",
  });

  return result.deletedCount === 1;
}

export {
  findOperatorBatches,
  findOperatorOrders,
  findOperatorBatchById,
  insertOperatorBatch,
  updateOperatorBatch,
  deleteDraftOperatorBatch,
};
