import express from "express";
import {
    applyLeave,
    reviewLeave,
    getAllLeaveRequests,
    getMyLeaves,
    generateMonthlyBills,
    getAllBills,
    getMyBill,
    downloadBillInvoice,
    createPaymentOrder,
    verifyPayment
} from "../controllers/billing.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";

const { STUDENT, WARDEN, ACCOUNTS } = ROLES;
const router = express.Router();

router.use(verifyJWT);

// Student: leave, bill, payment
router.post("/leave", authorizeRoles(STUDENT), applyLeave);
router.get("/leaves/my", authorizeRoles(STUDENT), getMyLeaves);
router.get("/my-bill", authorizeRoles(STUDENT), getMyBill);
router.post("/create-order", authorizeRoles(STUDENT), createPaymentOrder);
router.post("/verify-payment", authorizeRoles(STUDENT), verifyPayment);

// Invoice: the owning student or ACCOUNTS (checked in the controller)
router.get("/invoice/:id", authorizeRoles(STUDENT, ACCOUNTS), downloadBillInvoice);

// Warden: leave review
router.get("/leaves/all", authorizeRoles(WARDEN, ACCOUNTS), getAllLeaveRequests);
router.patch("/leave/:id/review", authorizeRoles(WARDEN), reviewLeave);

// Accounts: billing run and ledger
router.post("/generate-monthly", authorizeRoles(ACCOUNTS), generateMonthlyBills);
router.get("/all", authorizeRoles(ACCOUNTS), getAllBills);

export default router;
