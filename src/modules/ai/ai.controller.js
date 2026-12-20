import responseHandler from "../../utils/responseHandler.js";
import { getAssistantReply } from "./ai.service.js";

async function chat(req, res) {
  const data = await getAssistantReply(req.body);
  return responseHandler(res, 200, "AI response generated", data);
}

export { chat };
