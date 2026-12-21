import env from "./env.js";

function createConfigError() {
  const error = new Error("SSLCommerz is not configured");
  error.statusCode = 503;
  return error;
}

function isSslCommerzConfigured() {
  const {
    sslCommerzMode,
    sslCommerzStoreId,
    sslCommerzStorePassword,
    sslCommerzBackendUrl,
  } = env;

  if (
    !sslCommerzMode ||
    !sslCommerzStoreId?.trim() ||
    !sslCommerzStorePassword?.trim() ||
    !sslCommerzBackendUrl
  ) {
    return false;
  }

  return sslCommerzMode !== "live" || new URL(sslCommerzBackendUrl).protocol === "https:";
}

function getSslCommerzConfig() {
  const {
    sslCommerzMode,
    sslCommerzStoreId,
    sslCommerzStorePassword,
    sslCommerzBackendUrl,
  } = env;

  if (!isSslCommerzConfigured()) {
    throw createConfigError();
  }

  const backendUrl = new URL(sslCommerzBackendUrl);
  const gatewayHostname =
    sslCommerzMode === "sandbox" ? "sandbox.sslcommerz.com" : "securepay.sslcommerz.com";
  const gatewayBaseUrl = `https://${gatewayHostname}`;
  const callbackUrl = (path) => new URL(path, backendUrl).toString();

  return {
    mode: sslCommerzMode,
    storeId: sslCommerzStoreId,
    storePassword: sslCommerzStorePassword,
    gatewayHostname,
    initiationUrl: `${gatewayBaseUrl}/gwprocess/v4/api.php`,
    validationUrl: `${gatewayBaseUrl}/validator/api/validationserverAPI.php`,
    transactionQueryUrl: `${gatewayBaseUrl}/validator/api/merchantTransIDvalidationAPI.php`,
    successUrl: callbackUrl("/api/payments/callback/success"),
    failUrl: callbackUrl("/api/payments/callback/fail"),
    cancelUrl: callbackUrl("/api/payments/callback/cancel"),
    ipnUrl: callbackUrl("/api/payments/ipn"),
  };
}

export { getSslCommerzConfig, isSslCommerzConfigured };
