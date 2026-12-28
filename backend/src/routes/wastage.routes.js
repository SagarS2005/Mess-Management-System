import express from "express";
import {
    recordWastage,
    getWastageAnalytics,
    getDemandForecast
} from "../controllers/wastage.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";

const { MANAGER, WARDEN, ACCOUNTS } = ROLES;
const router = express.Router();

router.use(verifyJWT);

router.post("/record", authorizeRoles(MANAGER), recordWastage);
router.get("/analytics", authorizeRoles(MANAGER, WARDEN, ACCOUNTS), getWastageAnalytics);
router.get("/forecast", authorizeRoles(MANAGER, WARDEN), getDemandForecast);

export default router;
