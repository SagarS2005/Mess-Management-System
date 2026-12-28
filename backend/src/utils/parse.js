import { apiError } from "./apiError.js";

export const parseId = (value, name = "id") => {
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0) {
        throw new apiError(400, `${name} must be a positive integer`);
    }
    return n;
};

export const parseIntInRange = (value, name, min, max) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) {
        throw new apiError(400, `${name} must be an integer between ${min} and ${max}`);
    }
    return n;
};

export const requireText = (value, name, maxLen) => {
    if (typeof value !== "string" || value.trim() === "") {
        throw new apiError(400, `${name} is required`);
    }
    const trimmed = value.trim();
    if (trimmed.length > maxLen) {
        throw new apiError(400, `${name} must be at most ${maxLen} characters`);
    }
    return trimmed;
};
