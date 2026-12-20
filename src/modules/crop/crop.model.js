import { getDB } from "../../config/db.js";

const cropProjection = {
  name: 1,
  category: 1,
  image: 1,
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

export { findCrops, findCropById };
