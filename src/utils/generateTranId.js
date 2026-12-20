import { randomBytes } from "node:crypto";

function generateTranId() {
  return `KH${Date.now()}${randomBytes(6).toString("hex")}`;
}

export default generateTranId;
