function responseHandler(res, statusCode, message, data) {
  const body = {
    success: statusCode >= 200 && statusCode < 400,
    message,
  };

  if (data !== undefined) {
    body.data = data;
  }

  return res.status(statusCode).json(body);
}

module.exports = responseHandler;
