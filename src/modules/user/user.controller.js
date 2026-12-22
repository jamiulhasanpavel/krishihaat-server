import responseHandler from "../../utils/responseHandler.js";
import { updateUserProfile } from "./user.service.js";

function getCurrentUser(req, res) {
  return responseHandler(res, 200, "Current user profile", req.user);
}

async function patchCurrentUser(req, res) {
  const user = await updateUserProfile(req.user, req.body);
  return responseHandler(res, 200, "Profile updated successfully", user);
}

export { getCurrentUser, patchCurrentUser };
