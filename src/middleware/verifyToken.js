import { verifySessionJwt } from "../modules/auth/auth.service.js";

function unauthorizedError() {
  const error = new Error("Unauthorized");
  error.statusCode = 401;
  return error;
}

async function verifyToken(req, _res, next) {
  const authorization = req.get("authorization") || "";
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);

  if (!match) {
    return next(unauthorizedError());
  }

  const identity = await verifySessionJwt(match[1]);
  if (!identity) {
    return next(unauthorizedError());
  }

  req.auth = identity;
  return next();
}

export default verifyToken;
