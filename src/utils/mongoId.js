import { ObjectId } from "mongodb";

function mongoIdCandidates(id) {
  if (typeof id !== "string" || !/^[\da-f]{24}$/i.test(id)) {
    return [id];
  }

  return [new ObjectId(id), id];
}

export { mongoIdCandidates };
