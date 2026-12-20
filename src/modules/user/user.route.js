import { Router } from "express";
import verifyToken from "../../middleware/verifyToken.js";
import verifyUser from "../../middleware/verifyUser.js";
import { getCurrentUser } from "./user.controller.js";

const router = Router();

router.get("/me", verifyToken, verifyUser, getCurrentUser);

export default router;
