function forbiddenError() {
  const error = new Error("Forbidden");
  error.statusCode = 403;
  return error;
}

function verifyAdmin(req, _res, next) {
  if (req.user?.role !== "admin") {
    return next(forbiddenError());
  }

  return next();
}

export default verifyAdmin;
