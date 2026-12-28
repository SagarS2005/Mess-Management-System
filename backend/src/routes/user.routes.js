import express from "express";
import { getProfile, updateProfile, getAllStudents } from "../controllers/user.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.middleware.js";
import { updateProfileSchema } from "../validators/user.validator.js";
import { ROLES } from "../utils/constants.js";

const { MANAGER, WARDEN, ACCOUNTS } = ROLES;
const router = express.Router();

router.use(verifyJWT);

// Any signed-in user
router.get("/profile", getProfile);
router.patch("/profile", validate(updateProfileSchema), updateProfile);

// Staff
router.get("/students", authorizeRoles(MANAGER, WARDEN, ACCOUNTS), getAllStudents);

export default router;
