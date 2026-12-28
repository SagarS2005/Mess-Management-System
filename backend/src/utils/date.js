// All meal dates are "calendar dates in India". They are stored as UTC midnight of that date,
// so the value is identical no matter what timezone the server runs in.
const IST_TZ = "Asia/Kolkata";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const isValidDateStr = (value) => {
    if (typeof value !== "string" || !DATE_RE.test(value)) return false;
    const d = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
};

export const toDateOnly = (dateStr) => new Date(`${dateStr}T00:00:00.000Z`);

export const addDays = (dateStr, days) =>
    new Date(toDateOnly(dateStr).getTime() + days * DAY_MS).toISOString().slice(0, 10);

// Current India date (YYYY-MM-DD) and minutes since midnight.
export const getISTNow = (now = new Date()) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: IST_TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(now);
    const get = (type) => parts.find((p) => p.type === type).value;
    return {
        dateStr: `${get("year")}-${get("month")}-${get("day")}`,
        minutes: Number(get("hour")) * 60 + Number(get("minute"))
    };
};

export const todayIST = () => getISTNow().dateStr;

// First and last calendar day of a month, as UTC-midnight dates.
export const monthRange = (year, month) => ({
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 0))
});
