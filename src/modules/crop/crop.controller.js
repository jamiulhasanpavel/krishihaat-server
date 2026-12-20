import responseHandler from "../../utils/responseHandler.js";
import { getCropById, listCrops } from "./crop.service.js";

async function getCrops(req, res) {
  const crops = await listCrops({
    category: req.query.category,
    q: req.query.q,
  });

  return responseHandler(res, 200, "Crops retrieved successfully", crops);
}

async function getCrop(req, res) {
  const crop = await getCropById(req.params.cropId);
  return responseHandler(res, 200, "Crop retrieved successfully", crop);
}

export { getCrops, getCrop };
