import { getDB } from "../../config/db.js";

const cropProjection = {
  name: 1,
  category: 1,
  image: 1,
  season: 1,
  description: 1,
  isActive: 1,
};

async function findCrops(filter) {
  return getDB()
    .collection("crops")
    .find(filter, { projection: cropProjection })
    .sort({ name: 1 })
    .toArray();
}

async function findCropById(id) {
  return getDB()
    .collection("crops")
    .findOne({ _id: id }, { projection: cropProjection });
}

async function insertCrop(crop) {
  const result = await getDB().collection("crops").insertOne(crop);
  return { ...crop, _id: result.insertedId };
}

async function updateCrop(id, updates) {
  const result = await getDB().collection("crops").updateOne(
    { _id: id },
    { $set: updates },
  );
  return result.matchedCount === 1;
}

async function deleteCrop(id) {
  const result = await getDB().collection("crops").deleteOne({ _id: id });
  return result.deletedCount === 1;
}

export { findCrops, findCropById, insertCrop, updateCrop, deleteCrop };
