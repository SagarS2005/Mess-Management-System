import express from "express";
import { register, login, logout, getCurrentUser } from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.middleware.js";
import { loginGuard } from "../middlewares/rateLimit.js";
import { registerSchema, loginSchema } from "../validators/user.validator.js";
import { verifyJWT } from "../middlewares/auth.js";

const router = express.Router();

router.post("/register", validate(registerSchema), register); // always creates a STUDENT
router.post("/login", validate(loginSchema), loginGuard, login);
router.post("/logout", verifyJWT, logout);
router.get("/me", verifyJWT, getCurrentUser);

export default router;
