import cron from "node-cron";
import prisma from "../config/prisma.js";
import { getISTNow, toDateOnly } from "../utils/date.js";

/**
 * Clears expired un-attended daily meal opt-in/opt-out states from past days
 * while preserving all ATTENDED records for monthly billing & AI forecasting.
 */
export async function resetExpiredAttendance() {
    const { dateStr: today } = getISTNow();
    const todayStart = toDateOnly(today);

    try {
        const result = await prisma.mealAttendance.deleteMany({
            where: {
                date: { lt: todayStart },
                status: { in: ["OPTED_IN", "OPTED_OUT"] }
            }
        });
        console.log(
            `[AttendanceReset] Daily IST check (${today}): cleared ${result.count} expired un-attended record(s); ATTENDED billing history preserved.`
        );
        return result;
    } catch (err) {
        console.error("[AttendanceReset] Failed to reset expired attendance:", err.message);
        return null;
    }
}

/**
 * Runs catch-up cleanup on boot and schedules a daily reset at 12:00 AM IST (00:00).
 */
export function startAttendanceResetJob() {
    resetExpiredAttendance();

    const task = cron.schedule(
        "0 0 * * *",
        () => {
            resetExpiredAttendance();
        },
        { timezone: "Asia/Kolkata" }
    );

    console.log("Scheduled daily meal attendance reset job for 12:00 AM IST (Asia/Kolkata)");
    return task;
}
