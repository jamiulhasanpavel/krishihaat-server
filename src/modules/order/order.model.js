import { getDB } from "../../config/db.js";

const orderProjection = {
  batchId: 1,
  tranId: 1,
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

async function findBatchForOrder(batchId, session) {
  return getDB().collection("batches").findOne(
    { _id: batchId },
    {
      projection: {
        title: 1,
        cropName: 1,
        category: 1,
        district: 1,
        harvestDate: 1,
        pricePerKg: 1,
        availableKg: 1,
        minOrderKg: 1,
        deliveryCharge: 1,
        farmName: 1,
        operatorId: 1,
        operatorEmail: 1,
        status: 1,
      },
      session,
    },
  );
}

async function reserveBatchStock(batchId, quantityKg, updatedAt, session) {
  const result = await getDB().collection("batches").updateOne(
    {
      _id: batchId,
      status: "open",
      availableKg: { $gte: quantityKg },
      minOrderKg: { $lte: quantityKg },
    },
    {
      $inc: { availableKg: -quantityKg },
      $set: { updatedAt },
    },
    { session },
  );

  return result.modifiedCount === 1;
}

async function insertOrder(order, session) {
  const result = await getDB().collection("orders").insertOne(order, { session });
  return { ...order, _id: result.insertedId };
}

async function findOrdersByBuyer(buyerId, skip, limit) {
  const collection = getDB().collection("orders");
  const filter = { buyerId };
  const [items, totalItems] = await Promise.all([
    collection
      .find(filter, { projection: orderProjection })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return { items, totalItems };
}

async function findOrderByIdForBuyer(orderId, buyerId) {
  return getDB().collection("orders").findOne(
    { _id: orderId, buyerId },
    { projection: orderProjection },
  );
}

async function findBatchStatuses(batchIds) {
  if (batchIds.length === 0) {
    return [];
  }

  return getDB().collection("batches").find(
    { _id: { $in: batchIds } },
    { projection: { status: 1 } },
  ).toArray();
}

export {
  findBatchForOrder,
  reserveBatchStock,
  insertOrder,
  findOrdersByBuyer,
  findOrderByIdForBuyer,
  findBatchStatuses,
};
