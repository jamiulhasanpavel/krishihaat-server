import { mongoIdCandidates } from "../../utils/mongoId.js";
import { auth } from "./auth.js";
import { getDB } from "../../config/db.js";

async function verifySessionJwt(token) {
  const result = await auth.api.verifyJWT({
    body: { token },
  });
  const payload = result?.payload;

  if (
    !payload ||
    typeof payload.sub !== "string" ||
    typeof payload.sessionId !== "string"
  ) {
    return null;
  }

  const session = await getDB().collection("session").findOne(
    {
      _id: { $in: mongoIdCandidates(payload.sessionId) },
      userId: { $in: mongoIdCandidates(payload.sub) },
      expiresAt: { $gt: new Date() },
    },
    {
      projection: { _id: 1, userId: 1 },
    },
  );

  if (!session) {
    return null;
  }

  return {
    userId: payload.sub,
    sessionId: payload.sessionId,
  };
}

export { verifySessionJwt };
