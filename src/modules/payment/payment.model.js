import { getDB } from "../../config/db.js";

let paymentIndexesPromise;

const paymentProjection = {
  orderId: 1,
  buyerId: 1,
  tranId: 1,
  amount: 1,
  currency: 1,
  status: 1,
  gatewayPageUrl: 1,
  customerCity: 1,
  customerPostcode: 1,
  createdAt: 1,
  updatedAt: 1,
};

const paymentHistoryProjection = {
  orderId: 1,
  tranId: 1,
  amount: 1,
  currency: 1,
  status: 1,
  createdAt: 1,
};

async function ensurePaymentIndexes() {
  if (!paymentIndexesPromise) {
    paymentIndexesPromise = Promise.all([
      getDB().collection("payments").createIndex({ tranId: 1 }, { unique: true }),
      getDB().collection("payments").createIndex({ orderId: 1, buyerId: 1, status: 1 }),
    ]).catch((error) => {
      paymentIndexesPromise = undefined;
      throw error;
    });
  }

  return paymentIndexesPromise;
}

async function findOrderForPayment(orderId, buyerId, session) {
  return getDB().collection("orders").findOne(
    { _id: orderId, buyerId },
    {
      projection: {
        buyerId: 1,
        batchId: 1,
        tranId: 1,
        buyerName: 1,
        phone: 1,
        deliveryAddress: 1,
        quantityKg: 1,
        total: 1,
        status: 1,
        paymentStatus: 1,
        activePaymentTranId: 1,
        batchSnapshot: 1,
      },
      session,
    },
  );
}

async function findPaymentByTranId(tranId, session) {
  return getDB().collection("payments").findOne(
    { tranId },
    { projection: paymentProjection, session },
  );
}

async function insertPayment(payment, session) {
  const result = await getDB().collection("payments").insertOne(payment, { session });
  return { ...payment, _id: result.insertedId };
}

async function findBuyerPayments(buyerId, skip, limit) {
  const collection = getDB().collection("payments");
  const filter = { buyerId };
  const [items, totalItems] = await Promise.all([
    collection
      .find(filter, { projection: paymentHistoryProjection })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return { items, totalItems };
}

async function claimOrderPaymentAttempt(orderId, buyerId, tranId, updatedAt, session) {
  const result = await getDB().collection("orders").updateOne(
    {
      _id: orderId,
      buyerId,
      status: "pending",
      paymentStatus: "unpaid",
      $or: [
        { activePaymentTranId: { $exists: false } },
        { activePaymentTranId: null },
      ],
    },
    { $set: { activePaymentTranId: tranId, updatedAt } },
    { session },
  );

  return result.modifiedCount === 1;
}

async function updatePaymentInitiated(tranId, gatewayPageUrl, updatedAt) {
  const result = await getDB().collection("payments").updateOne(
    { tranId, status: "initiating" },
    {
      $set: {
        status: "initiated",
        gatewayPageUrl,
        updatedAt,
      },
    },
  );

  return result.modifiedCount === 1;
}

async function markPaymentInitiationFailed(tranId, updatedAt, session) {
  const result = await getDB().collection("payments").updateOne(
    { tranId, status: "initiating" },
    { $set: { status: "initiation_failed", updatedAt } },
    { session },
  );

  return result.modifiedCount === 1;
}

async function clearOrderPaymentAttempt(orderId, tranId, updatedAt, session) {
  const result = await getDB().collection("orders").updateOne(
    { _id: orderId, activePaymentTranId: tranId },
    {
      $unset: { activePaymentTranId: "" },
      $set: { updatedAt },
    },
    { session },
  );

  return result.modifiedCount === 1;
}

async function findOrderForSettlement(orderId, buyerId, session) {
  return getDB().collection("orders").findOne(
    { _id: orderId, buyerId },
    {
      projection: {
        buyerId: 1,
        batchId: 1,
        quantityKg: 1,
        status: 1,
        paymentStatus: 1,
        activePaymentTranId: 1,
      },
      session,
    },
  );
}

async function updatePaymentSettlement(tranId, status, gatewayReference, updatedAt, session) {
  const result = await getDB().collection("payments").updateOne(
    { tranId, status: { $in: ["initiating", "initiated"] } },
    {
      $set: {
        status,
        gatewayReference,
        updatedAt,
      },
      $unset: { gatewayPageUrl: "" },
    },
    { session },
  );

  return result.modifiedCount === 1;
}

async function updateOrderSettlement(order, tranId, status, paymentStatus, updatedAt, session) {
  const orderStatus = status === "paid"
    ? "confirmed"
    : status === "failed"
      ? "failed"
      : "cancelled";
  const result = await getDB().collection("orders").updateOne(
    {
      _id: order._id,
      buyerId: order.buyerId,
      status: "pending",
      paymentStatus: "unpaid",
      activePaymentTranId: tranId,
    },
    {
      $set: {
        status: orderStatus,
        paymentStatus,
        updatedAt,
      },
      $unset: { activePaymentTranId: "" },
    },
    { session },
  );

  return result.modifiedCount === 1;
}

async function releaseBatchStock(batchId, quantityKg, updatedAt, session) {
  const result = await getDB().collection("batches").updateOne(
    { _id: batchId },
    {
      $inc: { availableKg: quantityKg },
      $set: { updatedAt },
    },
    { session },
  );

  return result.modifiedCount === 1;
}

async function decrementBatchStock(batchId, quantityKg, updatedAt, session) {
  return getDB().collection("batches").findOneAndUpdate(
    {
      _id: batchId,
      status: "open",
      availableKg: { $gte: quantityKg },
    },
    {
      $inc: { availableKg: -quantityKg },
      $set: { updatedAt },
    },
    { session, returnDocument: "after" },
  );
}

async function markOversoldOrder(order, tranId, updatedAt, session) {
  const result = await getDB().collection("orders").updateOne(
    {
      _id: order._id,
      buyerId: order.buyerId,
      status: "pending",
      paymentStatus: "unpaid",
      activePaymentTranId: tranId,
    },
    {
      $set: {
        status: "cancelled",
        paymentStatus: "refund_pending",
        updatedAt,
      },
      $unset: { activePaymentTranId: "" },
    },
    { session },
  );
  return result.modifiedCount === 1;
}

export {
  ensurePaymentIndexes,
  findOrderForPayment,
  findPaymentByTranId,
  insertPayment,
  findBuyerPayments,
  claimOrderPaymentAttempt,
  updatePaymentInitiated,
  markPaymentInitiationFailed,
  clearOrderPaymentAttempt,
  findOrderForSettlement,
  updatePaymentSettlement,
  updateOrderSettlement,
  releaseBatchStock,
  decrementBatchStock,
  markOversoldOrder,
};
