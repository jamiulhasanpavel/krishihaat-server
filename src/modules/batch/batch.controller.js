import responseHandler from "../../utils/responseHandler.js";
import { getBatchById, listBatches } from "./batch.service.js";

async function getBatches(req, res) {
  const batches = await listBatches({
    q: req.query.search || req.query.q,
    category: req.query.category,
    district: req.query.district,
    page: req.query.page,
    limit: req.query.limit,
    sortBy: req.query.sort,
    availableOnly: req.query.availableOnly,
  });

  return responseHandler(res, 200, "Batches retrieved successfully", batches);
}

async function getBatch(req, res) {
  const batch = await getBatchById(req.params.batchId);
  return responseHandler(res, 200, "Batch retrieved successfully", batch);
}

export { getBatches, getBatch };
