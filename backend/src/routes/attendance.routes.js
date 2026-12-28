import express from "express";
import {
    toggleMealOptStatus,
    generateStudentQR,
    scanAndCheckIn,
    getMealHeadcount,
    getMyAttendance,
    getMealScheduleStatus
} from "../controllers/attendance.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";

const { STUDENT, MANAGER, WARDEN, ACCOUNTS } = ROLES;
const router = express.Router();

router.use(verifyJWT);

// Shared schedule & daily reset status
router.get("/schedule", getMealScheduleStatus);

// Student
router.post("/opt-status", authorizeRoles(STUDENT), toggleMealOptStatus);
router.get("/my-qr", authorizeRoles(STUDENT), generateStudentQR);
router.get("/my-history", authorizeRoles(STUDENT), getMyAttendance);

// Mess counter / staff
router.post("/check-in", authorizeRoles(MANAGER, WARDEN), scanAndCheckIn);
router.get("/headcount", authorizeRoles(MANAGER, WARDEN, ACCOUNTS), getMealHeadcount);

export default router;
