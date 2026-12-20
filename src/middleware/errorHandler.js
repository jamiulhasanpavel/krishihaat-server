import responseHandler from "../utils/responseHandler.js";

function errorHandler(error, _req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const candidateStatus = error && (error.statusCode || error.status);
  const statusCode =
    Number.isInteger(candidateStatus) && candidateStatus >= 400 && candidateStatus <= 599
      ? candidateStatus
      : 500;
  const message =
    statusCode === 503
      ? "Service unavailable"
      : statusCode >= 500
        ? "Internal server error"
        : error && error.message
          ? error.message
          : "Request failed";

  if (statusCode >= 500) {
    const errorName = error && error.name ? error.name : "Error";
    console.error(`Unhandled request error (${errorName})`);
  }

  return responseHandler(res, statusCode, message);
}

export default errorHandler;
