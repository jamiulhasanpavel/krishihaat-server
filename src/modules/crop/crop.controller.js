import responseHandler from "../../utils/responseHandler.js";
import {
  createCrop as createCropRecord,
  getCropById,
  listCrops,
  removeCrop,
  updateCrop as updateCropRecord,
} from "./crop.service.js";

async function getCrops(req, res) {
  const crops = await listCrops({
    category: req.query.category,
    q: req.query.search || req.query.q,
  });

  return responseHandler(res, 200, "Crops retrieved successfully", crops);
}

async function getCrop(req, res) {
  const crop = await getCropById(req.params.cropId);
  return responseHandler(res, 200, "Crop retrieved successfully", crop);
}

async function createCrop(req, res) {
  const crop = await createCropRecord(req.body);
  return responseHandler(res, 201, "Crop created successfully", crop);
}

async function updateCrop(req, res) {
  const crop = await updateCropRecord(req.params.cropId, req.body);
  return responseHandler(res, 200, "Crop updated successfully", crop);
}

async function deleteCrop(req, res) {
  const result = await removeCrop(req.params.cropId);
  return responseHandler(res, 200, "Crop deleted successfully", result);
}

export { getCrops, getCrop, createCrop, updateCrop, deleteCrop };
