import { getUserProfile } from "../modules/user/user.service.js";

function unauthorizedError() {
  const error = new Error("Unauthorized");
  error.statusCode = 401;
  return error;
}

async function verifyUser(req, _res, next) {
  if (!req.auth?.userId) {
    return next(unauthorizedError());
  }

  const user = await getUserProfile(req.auth.userId);
  if (!user) {
    return next(unauthorizedError());
  }

  req.user = user;
  return next();
}

export default verifyUser;
