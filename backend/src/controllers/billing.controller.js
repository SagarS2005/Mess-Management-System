import crypto from "crypto";
import PDFDocument from "pdfkit";
import prisma from "../config/prisma.js";
import razorpayInstance, { isRazorpayConfigured } from "../config/razorpay.js";
import { apiError } from "../utils/apiError.js";
import { apiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ROLES } from "../utils/constants.js";
import { DAY_MS, getISTNow, isValidDateStr, monthRange, toDateOnly } from "../utils/date.js";
import { parseId, parseIntInRange, requireText } from "../utils/parse.js";

const DEFAULT_RATES = { BREAKFAST: 40, LUNCH: 70, SNACKS: 30, DINNER: 80 };
const DAILY_REBATE_RATE = 150; // Rs. per approved leave day

const isProd = () => process.env.NODE_ENV === "production";
const dayIndex = (d) => Math.floor(d.getTime() / DAY_MS);

// Number of distinct days covered by the leaves inside [start, end]; overlapping leaves count once.
const countLeaveDays = (leaves, start, end) => {
    const s = dayIndex(start);
    const e = dayIndex(end);
    const intervals = leaves
        .map((l) => [Math.max(dayIndex(l.startDate), s), Math.min(dayIndex(l.endDate), e)])
        .filter(([a, b]) => a <= b)
        .sort((x, y) => x[0] - y[0]);

    let total = 0;
    let curStart = null;
    let curEnd = null;
    for (const [a, b] of intervals) {
        if (curEnd === null || a > curEnd + 1) {
            if (curEnd !== null) total += curEnd - curStart + 1;
            curStart = a;
            curEnd = b;
        } else {
            curEnd = Math.max(curEnd, b);
        }
    }
    if (curEnd !== null) total += curEnd - curStart + 1;
    return total;
};

// 1. Student submits a leave / rebate request
export const applyLeave = asyncHandler(async (req, res) => {
    const { startDate, endDate } = req.body;
    const reason = requireText(req.body.reason, "reason", 500);

    if (!isValidDateStr(startDate) || !isValidDateStr(endDate)) {
        throw new apiError(400, "startDate and endDate must be valid dates in YYYY-MM-DD format");
    }
    if (endDate < startDate) {
        throw new apiError(400, "End date cannot be earlier than start date");
    }

    const leave = await prisma.leaveRequest.create({
        data: {
            userId: req.user.id,
            startDate: toDateOnly(startDate),
            endDate: toDateOnly(endDate),
            reason,
            status: "PENDING"
        }
    });

    return res.status(201).json(new apiResponse(201, leave, "Leave request submitted for warden review"));
});

// 2. Warden approves / rejects a pending leave request
export const reviewLeave = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { status } = req.body;

    if (!["APPROVED", "REJECTED"].includes(status)) {
        throw new apiError(400, "Status must be either APPROVED or REJECTED");
    }

    const leave = await prisma.leaveRequest.findUnique({ where: { id } });
    if (!leave) throw new apiError(404, "Leave request not found");
    if (leave.status !== "PENDING") {
        throw new apiError(409, `This request was already ${leave.status.toLowerCase()}`);
    }

    const updated = await prisma.leaveRequest.update({
        where: { id },
        data: { status, approvedBy: req.user.name }
    });

    return res.status(200).json(new apiResponse(200, updated, `Leave request marked as ${status}`));
});

// 2b. Warden & Accounts: all leave requests
export const getAllLeaveRequests = asyncHandler(async (req, res) => {
    const { status } = req.query;
    const where = {};
    if (status) where.status = status;

    const leaves = await prisma.leaveRequest.findMany({
        where,
        include: { user: { select: { id: true, name: true, email: true, roomNo: true } } },
        orderBy: { createdAt: "desc" }
    });

    return res.status(200).json(new apiResponse(200, leaves, "Leave requests fetched"));
});

// 2c. Student: my leave requests
export const getMyLeaves = asyncHandler(async (req, res) => {
    const leaves = await prisma.leaveRequest.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: "desc" }
    });

    return res.status(200).json(new apiResponse(200, leaves, "My leave history retrieved"));
});

// 3. Accounts: calculate monthly bills for all students
export const generateMonthlyBills = asyncHandler(async (req, res) => {
    const m = parseIntInRange(req.body.month, "month", 1, 12);
    const y = parseIntInRange(req.body.year, "year", 2000, 2100);
    const { start, end } = monthRange(y, m);

    // Four queries total, instead of two per student.
    const [students, attendances, leaves, existingBills] = await Promise.all([
        prisma.user.findMany({ where: { role: ROLES.STUDENT } }),
        prisma.mealAttendance.findMany({
            where: { date: { gte: start, lte: end }, status: "ATTENDED" },
            select: { userId: true, mealType: true }
        }),
        prisma.leaveRequest.findMany({
            where: { status: "APPROVED", startDate: { lte: end }, endDate: { gte: start } }
        }),
        prisma.bill.findMany({ where: { month: m, year: y }, select: { userId: true, status: true } })
    ]);

    const attendanceByUser = new Map();
    for (const a of attendances) {
        if (!attendanceByUser.has(a.userId)) attendanceByUser.set(a.userId, []);
        attendanceByUser.get(a.userId).push(a);
    }
    const leavesByUser = new Map();
    for (const l of leaves) {
        if (!leavesByUser.has(l.userId)) leavesByUser.set(l.userId, []);
        leavesByUser.get(l.userId).push(l);
    }
    const paidUserIds = new Set(existingBills.filter((b) => b.status === "PAID").map((b) => b.userId));

    const skipped = [];
    const targets = [];
    const operations = [];

    for (const student of students) {
        // Never rewrite a bill the student has already paid.
        if (paidUserIds.has(student.id)) {
            skipped.push({ student: student.name, reason: "Already paid" });
            continue;
        }

        const meals = attendanceByUser.get(student.id) ?? [];
        const mealCharges = meals.reduce((sum, a) => sum + (DEFAULT_RATES[a.mealType] ?? 60), 0);
        const leaveDays = countLeaveDays(leavesByUser.get(student.id) ?? [], start, end);
        const rebate = leaveDays * DAILY_REBATE_RATE;
        const totalDue = Math.max(0, mealCharges - rebate);

        const values = { mealsCount: meals.length, amount: mealCharges, rebate, totalDue };

        targets.push(student.name);
        operations.push(
            prisma.bill.upsert({
                where: { userId_month_year: { userId: student.id, month: m, year: y } },
                update: values,
                create: { userId: student.id, month: m, year: y, ...values, status: "PENDING" }
            })
        );
    }

    const bills = await prisma.$transaction(operations);
    const generatedBills = bills.map((bill, i) => ({ student: targets[i], bill }));

    return res.status(200).json(
        new apiResponse(
            200,
            { totalGenerated: generatedBills.length, bills: generatedBills, skipped },
            `Bills calculated for ${m}/${y}`
        )
    );
});

// 3b. Accounts: ledger of all bills
export const getAllBills = asyncHandler(async (req, res) => {
    const where = {};
    if (req.query.month) where.month = parseIntInRange(req.query.month, "month", 1, 12);
    if (req.query.year) where.year = parseIntInRange(req.query.year, "year", 2000, 2100);
    if (req.query.status) where.status = req.query.status;

    const bills = await prisma.bill.findMany({
        where,
        include: { user: { select: { id: true, name: true, email: true, roomNo: true } } },
        orderBy: [{ year: "desc" }, { month: "desc" }]
    });

    return res.status(200).json(new apiResponse(200, bills, "Bills fetched"));
});

// 4. Student views their bill
export const getMyBill = asyncHandler(async (req, res) => {
    const now = getISTNow().dateStr;
    const m = req.query.month ? parseIntInRange(req.query.month, "month", 1, 12) : Number(now.slice(5, 7));
    const y = req.query.year ? parseIntInRange(req.query.year, "year", 2000, 2100) : Number(now.slice(0, 4));

    const bill = await prisma.bill.findUnique({
        where: { userId_month_year: { userId: req.user.id, month: m, year: y } }
    });

    return res.status(200).json(new apiResponse(200, bill, "Bill details retrieved"));
});

// 5. PDF invoice (the student who owns the bill, or ACCOUNTS)
export const downloadBillInvoice = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);

    const bill = await prisma.bill.findUnique({
        where: { id },
        include: { user: { select: { name: true, email: true, roomNo: true } } }
    });
    if (!bill) throw new apiError(404, "Bill not found");

    const isOwner = bill.userId === req.user.id;
    if (!isOwner && req.user.role !== ROLES.ACCOUNTS) {
        throw new apiError(403, "Unauthorized to view this invoice");
    }

    const safeName = bill.user.name.replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "") || "student";
    const doc = new PDFDocument({ margin: 50 });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="Invoice_${safeName}_${bill.month}_${bill.year}.pdf"`);
    doc.pipe(res);

    doc.font("Helvetica-Bold").fontSize(22).text("Smart College Mess Platform", { align: "center" });
    doc.font("Helvetica").fontSize(12).text("Official Monthly Mess Invoice", { align: "center" });
    doc.moveDown();
    doc.strokeColor("#cccccc").lineWidth(1).moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown();

    doc.fontSize(12);
    doc.text(`Invoice For: ${bill.month}/${bill.year}`);
    doc.text(`Student Name: ${bill.user.name}`);
    doc.text(`Email: ${bill.user.email}`);
    doc.text(`Room No: ${bill.user.roomNo || "N/A"}`);
    doc.text(`Status: ${bill.status}`);
    if (bill.razorpayPaymentId) {
        doc.text(`Payment Reference (UPI/ID): ${bill.razorpayPaymentId}`);
    }
    doc.moveDown();

    doc.font("Helvetica-Bold").fontSize(14).text("Summary of Charges:", { underline: true });
    doc.moveDown(0.5);
    doc.font("Helvetica").fontSize(12);
    doc.text(`Total Meals Attended: ${bill.mealsCount}`);
    doc.text(`Gross Meal Charges: Rs. ${bill.amount}`);
    doc.text(`Approved Leave Rebate: - Rs. ${bill.rebate}`);
    doc.moveDown();

    doc.font("Helvetica-Bold").fontSize(16).text(`Total Amount Due: Rs. ${bill.totalDue}`);
    doc.moveDown(2);

    doc.font("Helvetica-Oblique")
        .fontSize(10)
        .text("This is a computer-generated invoice. No physical signature required.", { align: "center" });

    doc.end();
});

// 6. Razorpay: create an order for a bill (STUDENT)
export const createPaymentOrder = asyncHandler(async (req, res) => {
    const billId = parseId(req.body.billId, "billId");
    const userId = req.user.id;

    if (!isRazorpayConfigured && isProd()) {
        throw new apiError(503, "Online payments are not configured");
    }

    const bill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!bill) throw new apiError(404, "Bill record not found");
    if (bill.userId !== userId) throw new apiError(403, "Unauthorized to pay for this bill");
    if (bill.status === "PAID") throw new apiError(400, "This bill is already paid");

    const amountInPaise = Math.round(Number(bill.totalDue) * 100);
    if (amountInPaise < 100) {
        throw new apiError(400, "There is no payable amount on this bill");
    }

    let orderId = `order_sim_${Date.now()}`;

    if (isRazorpayConfigured && razorpayInstance) {
        try {
            const order = await razorpayInstance.orders.create({
                amount: amountInPaise,
                currency: "INR",
                receipt: `bill_${bill.id}`,
                notes: { userId: String(userId), billId: String(bill.id), month: `${bill.month}/${bill.year}` }
            });
            orderId = order.id;
        } catch (err) {
            console.error("Razorpay order creation error:", err);
            throw new apiError(502, "Could not create the payment order. Please try again.");
        }
    }

    await prisma.bill.update({ where: { id: bill.id }, data: { razorpayOrderId: orderId } });

    return res.status(200).json(
        new apiResponse(
            200,
            {
                orderId,
                amount: amountInPaise,
                currency: "INR",
                keyId: process.env.RAZORPAY_KEY_ID || "rzp_test_placeholder_key",
                isDemoMode: !isRazorpayConfigured,
                bill: { id: bill.id, totalDue: bill.totalDue, month: bill.month, year: bill.year }
            },
            "Razorpay payment order initialized"
        )
    );
});

const signaturesMatch = (expected, received) => {
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(String(received), "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// 7. Razorpay: verify the payment and mark the bill PAID (STUDENT)
export const verifyPayment = asyncHandler(async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const billId = parseId(req.body.billId, "billId");

    if (typeof razorpay_order_id !== "string" || typeof razorpay_payment_id !== "string") {
        throw new apiError(400, "order ID and payment ID are required");
    }

    const bill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!bill || bill.userId !== req.user.id) {
        throw new apiError(404, "Bill not found or unauthorized");
    }
    if (bill.status === "PAID") {
        throw new apiError(409, "This bill is already paid");
    }
    // The order must be the one we created for THIS bill.
    if (!bill.razorpayOrderId || bill.razorpayOrderId !== razorpay_order_id) {
        throw new apiError(400, "Order does not match this bill. Please start the payment again.");
    }

    if (isRazorpayConfigured) {
        // Live mode: the signature is mandatory.
        if (!razorpay_signature) {
            throw new apiError(400, "Payment signature is required");
        }
        const expected = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest("hex");
        if (!signaturesMatch(expected, razorpay_signature)) {
            throw new apiError(400, "Invalid payment signature. Verification failed.");
        }
    } else if (isProd() || !razorpay_order_id.startsWith("order_sim_")) {
        // Simulation mode exists for local testing only.
        throw new apiError(503, "Online payments are not configured");
    }

    // Conditional update so a double submit can't pay twice.
    const result = await prisma.bill.updateMany({
        where: { id: bill.id, status: { not: "PAID" } },
        data: { status: "PAID", razorpayPaymentId: razorpay_payment_id, paidAt: new Date() }
    });
    if (result.count === 0) {
        throw new apiError(409, "This bill is already paid");
    }

    const updatedBill = await prisma.bill.findUnique({ where: { id: bill.id } });

    return res
        .status(200)
        .json(new apiResponse(200, updatedBill, "Payment verified successfully! Bill status updated to PAID."));
});
