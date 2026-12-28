import { apiError } from "../utils/apiError.js";

// Minimal in-memory brute-force guard for /login (per IP + email). Use Redis or
// express-rate-limit if you ever run more than one server instance.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const failures = new Map();

const keyFor = (req) => `${req.ip}:${String(req.body?.email || "").toLowerCase()}`;

setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of failures) {
        if (entry.resetAt <= now) failures.delete(key);
    }
}, WINDOW_MS).unref();

export const loginGuard = (req, res, next) => {
    const entry = failures.get(keyFor(req));
    if (entry && entry.resetAt > Date.now() && entry.count >= MAX_FAILURES) {
        res.set("Retry-After", String(Math.ceil((entry.resetAt - Date.now()) / 1000)));
        throw new apiError(429, "Too many failed login attempts. Try again in a few minutes.");
    }
    next();
};

export const recordFailedLogin = (req) => {
    const key = keyFor(req);
    const now = Date.now();
    const entry = failures.get(key);
    if (!entry || entry.resetAt <= now) {
        failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
    } else {
        entry.count += 1;
    }
};

export const clearFailedLogins = (req) => {
    failures.delete(keyFor(req));
};
