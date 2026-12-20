function forbiddenError() {
  const error = new Error("Forbidden");
  error.statusCode = 403;
  return error;
}

function verifyOperator(req, _res, next) {
  if (req.user?.role !== "operator") {
    return next(forbiddenError());
  }

  return next();
}

export default verifyOperator;
