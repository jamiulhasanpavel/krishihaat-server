function forbiddenError() {
  const error = new Error("Forbidden");
  error.statusCode = 403;
  return error;
}

function verifyBuyer(req, _res, next) {
  if (req.user?.role !== "user" || req.user?.accountType === "operator") {
    return next(forbiddenError());
  }

  return next();
}

export default verifyBuyer;
