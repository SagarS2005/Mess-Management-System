import express from "express";
import {
    submitComplaint,
    getMyComplaints,
    getAllComplaints,
    updateComplaintStatus
} from "../controllers/complaint.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.js";
import { upload } from "../middlewares/multer.js";
import { ROLES } from "../utils/constants.js";

const { STUDENT, MANAGER, WARDEN } = ROLES;
const router = express.Router();

router.use(verifyJWT);

// Student (role check runs BEFORE multer so non-students can't write files to disk)
router.post("/submit", authorizeRoles(STUDENT), upload.single("photo"), submitComplaint);
router.get("/my", authorizeRoles(STUDENT), getMyComplaints);

// Warden / Manager
router.get("/all", authorizeRoles(WARDEN, MANAGER), getAllComplaints);
router.patch("/:id/status", authorizeRoles(WARDEN, MANAGER), updateComplaintStatus);

export default router;
