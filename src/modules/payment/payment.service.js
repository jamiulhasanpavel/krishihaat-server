import { ObjectId } from "mongodb";
import { getMongoClient } from "../../config/db.js";
import { getSslCommerzConfig } from "../../config/sslcommerz.js";
import generateTranId from "../../utils/generateTranId.js";
import {
  claimOrderPaymentAttempt,
  clearOrderPaymentAttempt,
  ensurePaymentIndexes,
  findOrderForPayment,
  findOrderForSettlement,
  findBuyerPayments,
  findPaymentByTranId,
  insertPayment,
  markPaymentInitiationFailed,
  releaseBatchStock,
  updateOrderSettlement,
  updatePaymentInitiated,
  updatePaymentSettlement,
  decrementBatchStock,
  markOversoldOrder,
} from "./payment.model.js";

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function parsePageValue(value, field, defaultValue, maximum) {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw createHttpError(400, `Invalid ${field}`);
  }

  const number = Number(value);
  if (!Number.isSafeInteger(number) || number > maximum) {
    throw createHttpError(400, `Invalid ${field}`);
  }

  return number;
}

function requiredString(value, field, minLength, maxLength) {
  if (typeof value !== "string") {
    throw createHttpError(400, `Invalid ${field}`);
  }

  const normalized = value.trim();
  if (normalized.length < minLength || normalized.length > maxLength) {
    throw createHttpError(400, `Invalid ${field}`);
  }

  return normalized;
}

function amountInMinorUnits(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) {
    return null;
  }

  const minorUnits = Math.round(amount * 100);
  if (Math.abs(amount * 100 - minorUnits) > 0.000001) {
    return null;
  }

  return minorUnits;
}

function hasExpectedAmountAndCurrency(transaction, payment) {
  return (
    transaction.tran_id === payment.tranId &&
    (transaction.currency_type || transaction.currency) === payment.currency &&
    amountInMinorUnits(transaction.amount) === amountInMinorUnits(payment.amount)
  );
}

async function requestGatewayJson(url, options) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(15000),
    });
  } catch (cause) {
    const error = createHttpError(503, "Could not connect to SSLCommerz");
    error.cause = cause;
    throw error;
  }

  if (!response.ok) {
    throw createHttpError(502, "SSLCommerz returned an unsuccessful response");
  }

  try {
    const data = await response.json();
    if (!data || typeof data !== "object") {
      throw new Error("Invalid JSON response");
    }

    return data;
  } catch (cause) {
    const error = createHttpError(502, "SSLCommerz returned an invalid response");
    error.cause = cause;
    throw error;
  }
}

async function createPaymentAttempt(orderId, buyerId, buyerEmail, customerCity, customerPostcode) {
  await ensurePaymentIndexes();
  const session = getMongoClient().startSession();
  let prepared;

  try {
    await session.withTransaction(async () => {
      const order = await findOrderForPayment(orderId, buyerId, session);
      if (!order) {
        throw createHttpError(404, "Order not found");
      }
      if (order.status !== "pending" || order.paymentStatus !== "unpaid") {
        throw createHttpError(409, "Order is not awaiting payment");
      }
      if (
        typeof order.buyerName !== "string" ||
        order.buyerName.length > 50 ||
        typeof order.phone !== "string" ||
        order.phone.length > 20 ||
        typeof order.deliveryAddress !== "string" ||
        order.deliveryAddress.length > 100
      ) {
        throw createHttpError(400, "Order contact details exceed SSLCommerz field limits");
      }

      const minorUnits = amountInMinorUnits(order.total);
      if (minorUnits === null || minorUnits < 1000 || minorUnits > 50000000) {
        throw createHttpError(400, "Order amount must be between BDT 10 and BDT 500,000");
      }

      if (order.activePaymentTranId) {
        const existingPayment = await findPaymentByTranId(order.activePaymentTranId, session);
        if (!existingPayment) {
          throw createHttpError(500, "Active payment attempt was not found");
        }
        if (existingPayment.status === "initiated" && existingPayment.gatewayPageUrl) {
          prepared = { order, payment: existingPayment, reused: true };
          return;
        }

        throw createHttpError(409, "A payment attempt is already in progress");
      }

      const now = new Date();
      const tranId = typeof order.tranId === "string" && order.tranId
        ? order.tranId
        : generateTranId();
      const claimed = await claimOrderPaymentAttempt(
        orderId,
        buyerId,
        tranId,
        now,
        session,
      );
      if (!claimed) {
        throw createHttpError(409, "Order payment state changed; refresh and try again");
      }

      const payment = await insertPayment(
        {
          orderId,
          buyerId,
          batchId: order.batchId,
          buyerEmail,
          operatorEmail: order.batchSnapshot?.operatorEmail || null,
          cropName: order.batchSnapshot?.cropName || null,
          tranId,
          amount: Number((minorUnits / 100).toFixed(2)),
          currency: "BDT",
          customerCity,
          customerPostcode,
          status: "initiating",
          createdAt: now,
          updatedAt: now,
        },
        session,
      );

      prepared = { order, payment, reused: false };
    });
  } finally {
    await session.endSession();
  }

  return prepared;
}

function buildInitiationFields(config, payment, order, email) {
  const addressLine1 = order.deliveryAddress.slice(0, 50);
  const addressLine2 = order.deliveryAddress.slice(50, 100);
  const batchTitle = order.batchSnapshot.title || "KrishiHaat harvest";

  return new URLSearchParams({
    store_id: config.storeId,
    store_passwd: config.storePassword,
    total_amount: payment.amount.toFixed(2),
    currency: payment.currency,
    tran_id: payment.tranId,
    success_url: config.successUrl,
    fail_url: config.failUrl,
    cancel_url: config.cancelUrl,
    ipn_url: config.ipnUrl,
    shipping_method: "Courier",
    product_name: batchTitle,
    product_category: "Agriculture",
    product_profile: "general",
    num_of_item: String(order.quantityKg),
    cus_name: order.buyerName,
    cus_email: email,
    cus_add1: addressLine1,
    cus_add2: addressLine2,
    cus_city: payment.customerCity,
    cus_postcode: payment.customerPostcode,
    cus_country: "Bangladesh",
    cus_phone: order.phone,
    ship_name: order.buyerName,
    ship_add1: addressLine1,
    ship_add2: addressLine2,
    ship_city: payment.customerCity,
    ship_postcode: payment.customerPostcode,
    ship_country: "Bangladesh",
  });
}

function isAllowedGatewayUrl(value, config) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === config.gatewayHostname &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

async function failInitiation(payment) {
  const session = getMongoClient().startSession();
  try {
    await session.withTransaction(async () => {
      const markedFailed = await markPaymentInitiationFailed(
        payment.tranId,
        new Date(),
        session,
      );
      if (markedFailed) {
        const cleared = await clearOrderPaymentAttempt(
          payment.orderId,
          payment.tranId,
          new Date(),
          session,
        );
        if (!cleared) {
          throw createHttpError(409, "Order payment attempt changed");
        }
      }
    });
  } finally {
    await session.endSession();
  }
}

async function listBuyerPayments(buyerId, query) {
  if (typeof buyerId !== "string" || !buyerId) {
    throw createHttpError(401, "Unauthorized");
  }

  const page = parsePageValue(query.page, "page", 1, 10000);
  const limit = parsePageValue(query.limit, "limit", 20, 100);
  const result = await findBuyerPayments(buyerId, (page - 1) * limit, limit);

  return {
    items: result.items.map((payment) => ({
      id: payment._id.toString(),
      orderId: payment.orderId.toString(),
      transactionId: payment.tranId,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      createdAt: payment.createdAt,
    })),
    pagination: {
      page,
      limit,
      totalItems: result.totalItems,
      totalPages: Math.ceil(result.totalItems / limit),
    },
  };
}

async function initiatePayment(buyerId, email, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw createHttpError(400, "Invalid payment details");
  }

  if (typeof input.orderId !== "string" || !/^[\da-f]{24}$/i.test(input.orderId)) {
    throw createHttpError(400, "Invalid order ID");
  }

  const customerCity = requiredString(input.customerCity, "customer city", 2, 50);
  const customerPostcode = requiredString(input.customerPostcode, "customer postcode", 4, 4);
  if (!/^\d{4}$/.test(customerPostcode)) {
    throw createHttpError(400, "Customer postcode must be a four-digit Bangladesh postcode");
  }
  const customerEmail = typeof email === "string" ? email.trim() : "";
  if (!customerEmail || customerEmail.length > 50) {
    throw createHttpError(400, "A valid email address is required for payment");
  }

  const config = getSslCommerzConfig();
  const orderId = new ObjectId(input.orderId);
  const prepared = await createPaymentAttempt(
    orderId,
    buyerId,
    customerEmail,
    customerCity,
    customerPostcode,
  );
  if (prepared.reused) {
    return {
      status: "initiated",
      tranId: prepared.payment.tranId,
      gatewayUrl: prepared.payment.gatewayPageUrl,
    };
  }

  const formData = new FormData();
  for (const [key, value] of buildInitiationFields(
    config,
    prepared.payment,
    prepared.order,
    customerEmail,
  )) {
    formData.append(key, value);
  }

  let gatewayResponse;
  try {
    gatewayResponse = await requestGatewayJson(config.initiationUrl, {
      method: "POST",
      body: formData,
    });
  } catch (error) {
    if (error.statusCode === 502) {
      await failInitiation(prepared.payment);
    }
    throw error;
  }

  if (
    gatewayResponse.status !== "SUCCESS" ||
    !isAllowedGatewayUrl(gatewayResponse.GatewayPageURL, config)
  ) {
    await failInitiation(prepared.payment);
    throw createHttpError(502, "SSLCommerz could not start the payment session");
  }

  const gatewayPageUrl = gatewayResponse.GatewayPageURL;
  const updated = await updatePaymentInitiated(
    prepared.payment.tranId,
    gatewayPageUrl,
    new Date(),
  );
  if (!updated) {
    const currentPayment = await findPaymentByTranId(prepared.payment.tranId);
    if (currentPayment && ["VALID", "FAILED", "CANCELLED"].includes(currentPayment.status)) {
      return {
        status: currentPayment.status,
        orderId: currentPayment.orderId.toString(),
      };
    }

    throw createHttpError(409, "Payment session state changed; check the order before retrying");
  }

  return {
    status: "initiated",
    tranId: prepared.payment.tranId,
    gatewayUrl: gatewayPageUrl,
  };
}

function validateTransactionResponse(transaction, payment, valId) {
  return (
    transaction &&
    ["VALID", "VALIDATED"].includes(transaction.status) &&
    transaction.tran_id === payment.tranId &&
    (!transaction.val_id || transaction.val_id === valId) &&
    hasExpectedAmountAndCurrency(transaction, payment)
  );
}

async function validateByValId(config, payment, valId) {
  if (typeof valId !== "string" || !valId.trim() || valId.length > 100) {
    throw createHttpError(400, "Invalid SSLCommerz validation ID");
  }

  const url = new URL(config.validationUrl);
  url.search = new URLSearchParams({
    val_id: valId.trim(),
    store_id: config.storeId,
    store_passwd: config.storePassword,
    v: "1",
    format: "json",
  }).toString();
  const transaction = await requestGatewayJson(url, { method: "GET" });

  if (!validateTransactionResponse(transaction, payment, valId.trim())) {
    throw createHttpError(400, "SSLCommerz transaction validation failed");
  }

  return transaction;
}

async function queryTransactionById(config, tranId) {
  const url = new URL(config.transactionQueryUrl);
  url.search = new URLSearchParams({
    tran_id: tranId,
    store_id: config.storeId,
    store_passwd: config.storePassword,
    v: "1",
    format: "json",
  }).toString();
  const result = await requestGatewayJson(url, { method: "GET" });
  const elements = Array.isArray(result)
    ? result
    : Array.isArray(result.element)
      ? result.element
      : result.element && typeof result.element === "object"
        ? [result.element]
        : result.tran_id
          ? [result]
          : [];

  return elements.find((element) => element.tran_id === tranId) || null;
}

async function settlePayment(payment, status, transaction) {
  const session = getMongoClient().startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const currentPayment = await findPaymentByTranId(payment.tranId, session);
      if (!currentPayment) {
        throw createHttpError(404, "Payment transaction not found");
      }
      if (["VALID", "FAILED", "CANCELLED"].includes(currentPayment.status)) {
        result = {
          orderId: currentPayment.orderId.toString(),
          status: currentPayment.status === "VALID"
            ? "paid"
            : currentPayment.status.toLowerCase(),
        };
        return;
      }
      if (!["initiating", "initiated"].includes(currentPayment.status)) {
        throw createHttpError(409, "Payment transaction is not active");
      }

      const order = await findOrderForSettlement(
        currentPayment.orderId,
        currentPayment.buyerId,
        session,
      );
      if (
        !order ||
        order.status !== "pending" ||
        order.paymentStatus !== "unpaid" ||
        order.activePaymentTranId !== currentPayment.tranId
      ) {
        throw createHttpError(409, "Order payment state changed");
      }

      const updatedAt = new Date();
      const gatewayReference = {
        valId: transaction.val_id || "",
        bankTranId: transaction.bank_tran_id || "",
        cardType: transaction.card_type || "",
        settledAt: updatedAt,
      };
      if (status === "paid") {
        const updatedBatch = await decrementBatchStock(
          order.batchId,
          order.quantityKg,
          updatedAt,
          session,
        );

        if (!updatedBatch) {
          const paymentUpdated = await updatePaymentSettlement(
            currentPayment.tranId,
            "VALID",
            gatewayReference,
            updatedAt,
            session,
          );
          const orderUpdated = await markOversoldOrder(
            order,
            currentPayment.tranId,
            updatedAt,
            session,
          );
          if (!paymentUpdated || !orderUpdated) {
            throw createHttpError(409, "Oversell refund state changed during settlement");
          }
          result = {
            orderId: currentPayment.orderId.toString(),
            status: "oversold_refund_pending",
          };
          return;
        }

        const paymentUpdated = await updatePaymentSettlement(
          currentPayment.tranId,
          "VALID",
          gatewayReference,
          updatedAt,
          session,
        );
        const orderUpdated = await updateOrderSettlement(
          order,
          currentPayment.tranId,
          "paid",
          "paid",
          updatedAt,
          session,
        );
        if (!paymentUpdated || !orderUpdated) {
          throw createHttpError(409, "Payment state changed during settlement");
        }
      } else {
        const settlementStatus = status === "failed" ? "FAILED" : "CANCELLED";
        const paymentUpdated = await updatePaymentSettlement(
          currentPayment.tranId,
          settlementStatus,
          gatewayReference,
          updatedAt,
          session,
        );
        const orderUpdated = await updateOrderSettlement(
          order,
          currentPayment.tranId,
          status,
          "unpaid",
          updatedAt,
          session,
        );
        if (!paymentUpdated || !orderUpdated) {
          throw createHttpError(409, "Payment state changed during settlement");
        }
      }

      result = {
        orderId: currentPayment.orderId.toString(),
        status,
      };
    });
  } finally {
    await session.endSession();
  }

  return result;
}

async function processGatewayCallback(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw createHttpError(400, "Invalid payment callback");
  }
  const tranId = payload.tran_id;
  if (typeof tranId !== "string" || !/^KH\d{13}[a-f\d]{12}$/i.test(tranId)) {
    throw createHttpError(400, "Invalid transaction ID");
  }

  const payment = await findPaymentByTranId(tranId);
  if (!payment) {
    throw createHttpError(404, "Payment transaction not found");
  }
  if (["VALID", "FAILED", "CANCELLED"].includes(payment.status)) {
    return {
      orderId: payment.orderId.toString(),
      status: payment.status === "VALID"
        ? "paid"
        : payment.status.toLowerCase(),
    };
  }

  const config = getSslCommerzConfig();
  if (
    payload.val_id &&
    ["VALID", "VALIDATED"].includes(payload.status)
  ) {
    const validated = await validateByValId(config, payment, payload.val_id);
    return settlePayment(payment, "paid", validated);
  }

  const transaction = await queryTransactionById(config, tranId);
  if (!transaction || !hasExpectedAmountAndCurrency(transaction, payment)) {
    return { orderId: payment.orderId.toString(), status: "pending" };
  }
  if (["VALID", "VALIDATED"].includes(transaction.status)) {
    const validated = await validateByValId(config, payment, transaction.val_id);
    return settlePayment(payment, "paid", validated);
  }
  if (transaction.status === "FAILED") {
    return settlePayment(payment, "failed", transaction);
  }
  if (transaction.status === "CANCELLED") {
    return settlePayment(payment, "cancelled", transaction);
  }

  return { orderId: payment.orderId.toString(), status: "pending" };
}

export { initiatePayment, listBuyerPayments, processGatewayCallback };
