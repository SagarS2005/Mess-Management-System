import * as ss from "simple-statistics";
import prisma from "../config/prisma.js";
import { apiError } from "../utils/apiError.js";
import { apiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { MEAL_TYPES, ROLES } from "../utils/constants.js";
import { DAY_MS, isValidDateStr, toDateOnly, todayIST } from "../utils/date.js";
import { parseId, parseIntInRange } from "../utils/parse.js";

const emptyByMeal = () =>
    Object.fromEntries(MEAL_TYPES.map((m) => [m, { prepared: 0, consumed: 0, wasted: 0 }]));

// 1. Record leftover / wasted food (MANAGER)
export const recordWastage = asyncHandler(async (req, res) => {
    const { date, mealType, remarks } = req.body;

    if (!isValidDateStr(date)) throw new apiError(400, "date must be in YYYY-MM-DD format");
    if (!MEAL_TYPES.includes(mealType)) {
        throw new apiError(400, `mealType must be one of ${MEAL_TYPES.join(", ")}`);
    }

    const prep = Number(req.body.preparedKg);
    const cons = Number(req.body.consumedKg);
    if (!Number.isFinite(prep) || !Number.isFinite(cons) || prep < 0 || cons < 0) {
        throw new apiError(400, "preparedKg and consumedKg must be non-negative numbers");
    }
    if (cons > prep) {
        throw new apiError(400, "consumedKg cannot be greater than preparedKg");
    }
    const wasted = prep - cons;

    const wastageDate = toDateOnly(date);

    let targetMenuId = req.body.menuId ? parseId(req.body.menuId, "menuId") : null;
    if (!targetMenuId) {
        const menu = await prisma.menu.findUnique({
            where: { date_mealType: { date: wastageDate, mealType } }
        });
        if (menu) targetMenuId = menu.id;
    }
    if (!targetMenuId) {
        const newMenu = await prisma.menu.create({
            data: { date: wastageDate, mealType, title: `${mealType} on ${date}` }
        });
        targetMenuId = newMenu.id;
    }

    const values = {
        date: wastageDate,
        mealType,
        preparedKg: prep,
        consumedKg: cons,
        wastedKg: wasted,
        remarks
    };

    const record = await prisma.foodWastage.upsert({
        where: { menuId: targetMenuId },
        update: values,
        create: { menuId: targetMenuId, ...values }
    });

    return res.status(200).json(new apiResponse(200, record, "Food wastage recorded successfully"));
});

// 2. Wastage analytics and portion suggestions
export const getWastageAnalytics = asyncHandler(async (req, res) => {
    const days = req.query.days ? parseIntInRange(req.query.days, "days", 1, 365) : 30;
    const startDate = new Date(toDateOnly(todayIST()).getTime() - days * DAY_MS);

    const records = await prisma.foodWastage.findMany({
        where: { date: { gte: startDate } },
        orderBy: { date: "asc" }
    });

    const byMealType = emptyByMeal();
    let totalPrepared = 0;
    let totalConsumed = 0;
    let totalWasted = 0;

    const trends = records.map((r) => {
        const prep = Number(r.preparedKg);
        const cons = Number(r.consumedKg);
        const wast = Number(r.wastedKg);

        totalPrepared += prep;
        totalConsumed += cons;
        totalWasted += wast;

        if (byMealType[r.mealType]) {
            byMealType[r.mealType].prepared += prep;
            byMealType[r.mealType].consumed += cons;
            byMealType[r.mealType].wasted += wast;
        }

        return {
            date: r.date.toISOString().slice(0, 10),
            mealType: r.mealType,
            preparedKg: prep,
            consumedKg: cons,
            wastedKg: wast,
            wasteRate: prep > 0 ? Number(((wast / prep) * 100).toFixed(1)) : 0
        };
    });

    const overallWasteRate = totalPrepared > 0 ? Number(((totalWasted / totalPrepared) * 100).toFixed(1)) : 0;

    const suggestions = [];
    if (records.length === 0) {
        suggestions.push("No wastage data recorded for this time range yet.");
    } else {
        if (overallWasteRate > 15) {
            suggestions.push(
                `High food waste detected (${overallWasteRate}%). Consider reducing bulk batch sizes by 10-15%.`
            );
        }
        const dinner = byMealType.DINNER;
        if (dinner.prepared > 0 && dinner.wasted / dinner.prepared > 0.2) {
            suggestions.push("Dinner experiences >20% wastage. Encourage students to submit opt-outs before 4:00 PM.");
        }
        if (suggestions.length === 0) {
            suggestions.push("Wastage is within optimal range (<10%). Excellent portion management!");
        }
    }

    return res.status(200).json(
        new apiResponse(
            200,
            {
                summary: {
                    totalPreparedKg: Number(totalPrepared.toFixed(1)),
                    totalConsumedKg: Number(totalConsumed.toFixed(1)),
                    totalWastedKg: Number(totalWasted.toFixed(1)),
                    overallWasteRate,
                    wastePercentage: overallWasteRate // kept so existing frontend code reading either key works
                },
                byMealType,
                trends,
                suggestions
            },
            "Wastage analytics computed"
        )
    );
});

// 3. Demand forecast for an upcoming meal (MANAGER / WARDEN)
export const getDemandForecast = asyncHandler(async (req, res) => {
    const { targetDate, mealType } = req.query;

    if (!isValidDateStr(targetDate)) throw new apiError(400, "targetDate must be in YYYY-MM-DD format");
    if (!MEAL_TYPES.includes(mealType)) {
        throw new apiError(400, `mealType must be one of ${MEAL_TYPES.join(", ")}`);
    }

    const forecastDate = toDateOnly(targetDate);
    const weekday = forecastDate.getUTCDay();

    const [totalStudents, currentOptOuts, past] = await Promise.all([
        prisma.user.count({ where: { role: ROLES.STUDENT } }),
        prisma.mealAttendance.count({ where: { date: forecastDate, mealType, status: "OPTED_OUT" } }),
        prisma.mealAttendance.findMany({
            where: {
                mealType,
                status: "ATTENDED",
                date: { gte: new Date(forecastDate.getTime() - 90 * DAY_MS), lt: forecastDate }
            },
            select: { date: true }
        })
    ]);

    const countByDate = new Map();
    for (const { date } of past) {
        const key = date.toISOString().slice(0, 10);
        countByDate.set(key, (countByDate.get(key) ?? 0) + 1);
    }

    // Prefer the same weekday (Sunday dinner is not Monday dinner) when there is enough history.
    const all = [...countByDate.entries()];
    const sameWeekday = all.filter(([d]) => toDateOnly(d).getUTCDay() === weekday).map(([, n]) => n);
    const turnouts = sameWeekday.length >= 3 ? sameWeekday : all.map(([, n]) => n);

    const available = Math.max(0, totalStudents - currentOptOuts);
    let predictedFootfall = Math.max(1, available);
    let confidence = "Low";

    if (turnouts.length >= 3) {
        const mean = ss.mean(turnouts);
        const stdev = ss.standardDeviation(turnouts);
        predictedFootfall = Math.round(Math.min(available, (mean + available) / 2));
        confidence = mean > 0 && stdev / mean < 0.1 ? "High" : "Moderate";
    }

    const avgPortionPerStudentKg = 0.35;
    const recommendedFoodKg = Number((predictedFootfall * avgPortionPerStudentKg).toFixed(1));

    return res.status(200).json(
        new apiResponse(
            200,
            {
                targetDate,
                mealType,
                totalEnrolledStudents: totalStudents,
                currentOptOuts,
                predictedFootfall,
                recommendedFoodKg,
                confidence,
                insights: [
                    `${currentOptOuts} students have explicitly opted out of ${mealType}.`,
                    `Estimated head-count: ~${predictedFootfall} students.`,
                    `Recommended cook quantity: ~${recommendedFoodKg} kg.`
                ]
            },
            "Demand forecast calculated"
        )
    );
});
