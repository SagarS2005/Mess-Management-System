import QRCode from "qrcode";
import prisma from "../config/prisma.js";
import { apiError } from "../utils/apiError.js";
import { apiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { MEAL_TYPES, ROLES } from "../utils/constants.js";
import { addDays, getISTNow, isValidDateStr, monthRange, toDateOnly } from "../utils/date.js";
import { signQrToken, verifyQrToken } from "../utils/jwt.js";
import { parseIntInRange } from "../utils/parse.js";

// Students register (opt-in / opt-out) BEFORE the registration deadline (India time).
// Once registered they can check in any time before the meal window closes.
// Daily attendance resets fresh every day at 12:00 AM IST (00:00).
const MEAL_SCHEDULE = {
    BREAKFAST: {
        registrationMinutes: 8 * 60,
        registrationStr: "08:00 AM",
        diningStartMinutes: 7 * 60 + 30,
        diningEndMinutes: 11 * 60 + 30,
        diningStartStr: "07:30 AM",
        diningEndStr: "11:30 AM (before Lunch starts)"
    },
    LUNCH: {
        registrationMinutes: 12 * 60,
        registrationStr: "12:00 PM",
        diningStartMinutes: 11 * 60 + 30,
        diningEndMinutes: 16 * 60 + 30,
        diningStartStr: "11:30 AM",
        diningEndStr: "04:30 PM (before Snacks starts)"
    },
    SNACKS: {
        registrationMinutes: 16 * 60 + 30,
        registrationStr: "04:30 PM",
        diningStartMinutes: 16 * 60 + 30,
        diningEndMinutes: 19 * 60 + 30,
        diningStartStr: "04:30 PM",
        diningEndStr: "07:30 PM (before Dinner starts)"
    },
    DINNER: {
        registrationMinutes: 19 * 60 + 30,
        registrationStr: "07:30 PM",
        diningStartMinutes: 19 * 60 + 30,
        diningEndMinutes: 24 * 60,
        diningStartStr: "07:30 PM",
        diningEndStr: "12:00 AM Midnight IST (daily reset)"
    }
};

const requireMealType = (value) => {
    if (!MEAL_TYPES.includes(value)) {
        throw new apiError(400, `mealType must be one of ${MEAL_TYPES.join(", ")}`);
    }
    return value;
};

const requireDate = (value, name = "date") => {
    if (!isValidDateStr(value)) {
        throw new apiError(400, `${name} must be a valid date in YYYY-MM-DD format`);
    }
    return value;
};

const isCutoffPassed = (dateStr, mealType) => {
    const { dateStr: today, minutes } = getISTNow();
    if (dateStr > today) return false; // future dates are always open
    if (dateStr < today) return true; // past dates are locked
    return minutes > MEAL_SCHEDULE[mealType].registrationMinutes;
};

const isDiningWindowPassed = (dateStr, mealType) => {
    const { dateStr: today, minutes } = getISTNow();
    if (dateStr > today) return false;
    if (dateStr < today) return true;
    return minutes >= MEAL_SCHEDULE[mealType].diningEndMinutes;
};

const isDiningWindowNotStarted = (dateStr, mealType) => {
    const { dateStr: today, minutes } = getISTNow();
    if (dateStr > today) return true;
    if (dateStr < today) return false;
    return minutes < MEAL_SCHEDULE[mealType].diningStartMinutes;
};

// 1. Opt in or out of a meal (STUDENT)
export const toggleMealOptStatus = asyncHandler(async (req, res) => {
    const { date, mealType, status } = req.body;
    const userId = req.user.id;

    if (!["OPTED_IN", "OPTED_OUT"].includes(status)) {
        throw new apiError(400, "Status must be either OPTED_IN or OPTED_OUT");
    }
    requireDate(date);
    requireMealType(mealType);

    if (isCutoffPassed(date, mealType)) {
        throw new apiError(
            400,
            `Registration for ${mealType} on ${date} closed at ${MEAL_SCHEDULE[mealType].registrationStr} IST. Students must register before this cutoff.`
        );
    }

    const mealDate = toDateOnly(date);
    const key = { userId_date_mealType: { userId, date: mealDate, mealType } };

    const existing = await prisma.mealAttendance.findUnique({ where: key });
    if (existing?.status === "ATTENDED") {
        throw new apiError(400, "Cannot change status. You have already attended this meal.");
    }

    const record = await prisma.mealAttendance.upsert({
        where: key,
        update: { status },
        create: { userId, date: mealDate, mealType, status }
    });

    return res
        .status(200)
        .json(new apiResponse(200, record, `Successfully set ${mealType} status to ${status}`));
});

// 2. Generate the student's QR pass (STUDENT)
export const generateStudentQR = asyncHandler(async (req, res) => {
    const user = req.user;

    if (user.role !== ROLES.STUDENT) {
        throw new apiError(403, "Meal passes are only issued to students");
    }

    const { dateStr: today, minutes } = getISTNow();
    const requested = req.query.mealType;

    let mealType = requested;
    const passDate = today;

    if (!MEAL_TYPES.includes(requested)) {
        // Daily reset at 00:00 IST:
        // 00:00-11:30 BREAKFAST, 11:30-16:30 LUNCH, 16:30-19:30 SNACKS, 19:30-24:00 DINNER
        if (minutes < 690) mealType = "BREAKFAST";
        else if (minutes < 990) mealType = "LUNCH";
        else if (minutes < 1170) mealType = "SNACKS";
        else mealType = "DINNER";
    } else if (isDiningWindowPassed(passDate, mealType)) {
        throw new apiError(
            400,
            `${mealType} dining window for ${passDate} ended at ${MEAL_SCHEDULE[mealType].diningEndStr}. Daily attendance resets at 12:00 AM IST.`
        );
    }

    const token = signQrToken({
        userId: user.id,
        name: user.name,
        roomNo: user.roomNo,
        date: passDate,
        mealType
    });

    const qrDataUrl = await QRCode.toDataURL(token);

    return res.status(200).json(
        new apiResponse(
            200,
            {
                qrDataUrl,
                token,
                currentMeal: mealType,
                deadlines: MEAL_SCHEDULE[mealType],
                student: { id: user.id, name: user.name, roomNo: user.roomNo }
            },
            "QR Code generated successfully"
        )
    );
});

// 3. Manager / warden scans the QR and checks the student in
export const scanAndCheckIn = asyncHandler(async (req, res) => {
    const { token, mealTypeOverride } = req.body;
    const staff = req.user;

    if (typeof token !== "string" || !token) {
        throw new apiError(400, "QR Token is required");
    }

    let decoded;
    try {
        decoded = verifyQrToken(token);
    } catch {
        throw new apiError(400, "Invalid or expired QR Token. Please ask the student to refresh.");
    }

    const mealType = requireMealType(mealTypeOverride ?? decoded.mealType);
    requireDate(decoded.date, "QR date");
    const { dateStr: today } = getISTNow();
    if (decoded.date < today) {
        throw new apiError(
            400,
            `QR pass for ${mealType} on ${decoded.date} expired after the 12:00 AM IST daily reset. Ask the student to refresh their pass.`
        );
    }
    if (decoded.date > today) {
        throw new apiError(400, `QR pass is for ${decoded.date} and cannot be checked in early.`);
    }
    if (isDiningWindowNotStarted(decoded.date, mealType)) {
        throw new apiError(
            400,
            `${mealType} serving hasn't started yet. Check-in opens at ${MEAL_SCHEDULE[mealType].diningStartStr} IST.`
        );
    }
    if (isDiningWindowPassed(decoded.date, mealType)) {
        throw new apiError(
            400,
            `${mealType} dining window on ${decoded.date} closed at ${MEAL_SCHEDULE[mealType].diningEndStr}. Daily attendance resets at 12:00 AM IST.`
        );
    }
    const mealDate = toDateOnly(decoded.date);
    const userId = decoded.userId;

    const student = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true, roomNo: true, role: true }
    });

    if (!student) {
        throw new apiError(404, "Student record not found");
    }
    if (student.role !== ROLES.STUDENT) {
        throw new apiError(400, `Invalid pass: '${student.name}' (${student.role}) is not an enrolled student.`);
    }

    const key = { userId_date_mealType: { userId, date: mealDate, mealType } };
    const attendance = await prisma.mealAttendance.findUnique({ where: key });

    const duplicate = (at) =>
        new apiError(
            409,
            `Duplicate Entry Blocked! ${student.name} (Room ${student.roomNo || "N/A"}) already checked in at ${new Date(
                at
            ).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}`
        );

    if (attendance?.status === "ATTENDED") {
        throw duplicate(attendance.checkedInAt);
    }

    const hadOptedOut = attendance?.status === "OPTED_OUT";
    const checkIn = { status: "ATTENDED", checkedInAt: new Date(), verifiedBy: staff.name };

    let updated;
    if (attendance) {
        // Conditional update: if two scanners race, only one flips the row to ATTENDED.
        const result = await prisma.mealAttendance.updateMany({
            where: { userId, date: mealDate, mealType, status: { not: "ATTENDED" } },
            data: checkIn
        });
        if (result.count === 0) {
            throw duplicate(new Date());
        }
        updated = await prisma.mealAttendance.findUnique({ where: key });
    } else {
        updated = await prisma.mealAttendance.create({
            data: { userId, date: mealDate, mealType, ...checkIn }
        });
    }

    return res.status(200).json(
        new apiResponse(
            200,
            {
                attendance: updated,
                student,
                warning: hadOptedOut ? "Notice: Student had originally opted out of this meal." : null
            },
            `Check-in verified for ${student.name}!`
        )
    );
});

// 4. Live headcount (MANAGER / WARDEN / ACCOUNTS)
export const getMealHeadcount = asyncHandler(async (req, res) => {
    const { date, mealType } = req.query;
    requireDate(date);
    requireMealType(mealType);

    const mealDate = toDateOnly(date);

    const [totalStudents, groups] = await Promise.all([
        prisma.user.count({ where: { role: ROLES.STUDENT } }),
        prisma.mealAttendance.groupBy({
            by: ["status"],
            where: { date: mealDate, mealType },
            _count: { _all: true }
        })
    ]);

    const countOf = (status) => groups.find((g) => g.status === status)?._count._all ?? 0;

    const attendedCount = countOf("ATTENDED");
    const optedOutCount = countOf("OPTED_OUT");
    const explicitlyOptedIn = countOf("OPTED_IN");
    // Anyone not explicitly opted out is expected to eat.
    const expectedDiners = Math.max(0, totalStudents - optedOutCount);

    return res.status(200).json(
        new apiResponse(
            200,
            {
                date,
                mealType,
                totalStudents,
                expectedDiners,
                optedOutCount,
                explicitlyOptedIn,
                attendedCount,
                pendingCount: Math.max(0, expectedDiners - attendedCount),
                isCutoffPassed: isCutoffPassed(date, mealType),
                isWindowStarted: !isDiningWindowNotStarted(date, mealType),
                isWindowPassed: isDiningWindowPassed(date, mealType),
                diningStartStr: MEAL_SCHEDULE[mealType].diningStartStr,
                todayIST: getISTNow().dateStr,
                resetsAt: "12:00 AM IST"
            },
            "Meal headcount metrics fetched"
        )
    );
});

// 4b. Schedule & daily midnight reset metadata (any signed-in user)
export const getMealScheduleStatus = asyncHandler(async (req, res) => {
    const { dateStr: today, minutes } = getISTNow();
    const targetDate = req.query.date ? requireDate(req.query.date) : today;
    const tomorrow = addDays(today, 1);

    const meals = Object.fromEntries(
        MEAL_TYPES.map((m) => [
            m,
            {
                ...MEAL_SCHEDULE[m],
                isCutoffPassed: isCutoffPassed(targetDate, m),
                isWindowStarted: !isDiningWindowNotStarted(targetDate, m),
                isWindowPassed: isDiningWindowPassed(targetDate, m)
            }
        ])
    );

    return res.status(200).json(
        new apiResponse(
            200,
            {
                date: targetDate,
                todayIST: today,
                tomorrowIST: tomorrow,
                minutesIST: minutes,
                minutesUntilReset: Math.max(0, 24 * 60 - minutes),
                nextResetAt: "12:00 AM IST",
                meals
            },
            "Meal schedule status retrieved"
        )
    );
});

// 5. A student's own monthly attendance (STUDENT)
export const getMyAttendance = asyncHandler(async (req, res) => {
    const now = getISTNow().dateStr;
    const month = req.query.month
        ? parseIntInRange(req.query.month, "month", 1, 12)
        : Number(now.slice(5, 7));
    const year = req.query.year
        ? parseIntInRange(req.query.year, "year", 2000, 2100)
        : Number(now.slice(0, 4));

    const { start, end } = monthRange(year, month);

    const records = await prisma.mealAttendance.findMany({
        where: { userId: req.user.id, date: { gte: start, lte: end } },
        orderBy: { date: "asc" }
    });

    return res.status(200).json(new apiResponse(200, records, "Attendance records retrieved"));
});
