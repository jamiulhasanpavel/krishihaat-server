import responseHandler from "../../utils/responseHandler.js";

function getCurrentUser(req, res) {
  return responseHandler(res, 200, "Current user profile", req.user);
}

export { getCurrentUser };
