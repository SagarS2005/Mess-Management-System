import express from "express";
import {
    setMenu,
    getMenuByDate,
    rateDish,
    createPoll,
    getActivePoll,
    castVote
} from "../controllers/menu.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";

const { STUDENT, MANAGER } = ROLES;
const router = express.Router();

router.use(verifyJWT);

// Menu
router.get("/daily", getMenuByDate); // any signed-in user
router.post("/daily", authorizeRoles(MANAGER), setMenu);
router.post("/rate-dish", authorizeRoles(STUDENT), rateDish);

// Weekly special poll
router.get("/poll/active", getActivePoll); // any signed-in user
router.post("/poll/create", authorizeRoles(MANAGER), createPoll);
router.post("/poll/vote", authorizeRoles(STUDENT), castVote);

export default router;
