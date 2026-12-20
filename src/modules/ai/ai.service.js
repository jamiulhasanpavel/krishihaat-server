import { generateGeminiText } from "../../services/gemini.js";

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateMessage(value, field) {
  if (typeof value !== "string") {
    throw createHttpError(400, `Invalid ${field}`);
  }

  const message = value.trim();
  if (!message || message.length > 1000) {
    throw createHttpError(400, `Invalid ${field}`);
  }

  return message;
}

function validateHistory(history) {
  if (history === undefined) {
    return [];
  }
  if (!Array.isArray(history) || history.length > 8 || history.length % 2 !== 0) {
    throw createHttpError(400, "History must contain up to four complete user and assistant turns");
  }

  return history.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw createHttpError(400, "Invalid conversation history");
    }

    const expectedRole = index % 2 === 0 ? "user" : "assistant";
    if (entry.role !== expectedRole) {
      throw createHttpError(400, "Conversation history roles must alternate user and assistant");
    }

    return {
      role: expectedRole,
      text: validateMessage(entry.content, "history message"),
    };
  });
}

async function getAssistantReply(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw createHttpError(400, "Invalid chat request");
  }

  const message = validateMessage(input.message, "message");
  const history = validateHistory(input.history);
  const conversation = JSON.stringify([
    ...history,
    { role: "user", text: message },
  ]);
  const reply = await generateGeminiText(conversation);

  return { reply };
}

export { getAssistantReply };
