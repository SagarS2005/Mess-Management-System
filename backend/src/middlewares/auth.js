import prisma from "../config/prisma.js";
import { apiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ROLE_VALUES } from "../utils/constants.js";
import { verifyAccessToken } from "../utils/jwt.js";

export const verifyJWT = asyncHandler(async (req, res, next) => {
    // Prefer an explicit Authorization header over a (possibly stale) cookie.
    const header = req.header("Authorization");
    const bearer = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
    const token = bearer || req.cookies?.accessToken;

    if (!token) {
        throw new apiError(401, "Unauthorized: Authentication token is missing");
    }

    // Only token problems are 401. Database failures below must NOT be reported as auth errors
    // (previously a Prisma/Neon error was swallowed here and returned as a 401 with the Prisma message).
    let decoded;
    try {
        decoded = verifyAccessToken(token);
    } catch (err) {
        throw new apiError(
            401,
            err?.name === "TokenExpiredError"
                ? "Session expired. Please log in again."
                : "Invalid access token. Please log in again."
        );
    }

    const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: { id: true, name: true, email: true, role: true, roomNo: true, createdAt: true }
    });

    if (!user) {
        throw new apiError(401, "Invalid access token: user no longer exists");
    }

    if (!ROLE_VALUES.includes(user.role)) {
        throw new apiError(403, `Account has an unsupported role '${user.role}'`);
    }

    req.user = user;
    next();
});

export const authorizeRoles = (...allowedRoles) => {
    // Catch typos like "mess_manager" when the server boots, not on the first request.
    const unknown = allowedRoles.filter((r) => !ROLE_VALUES.includes(r));
    if (allowedRoles.length === 0 || unknown.length > 0) {
        throw new Error(`authorizeRoles called with unknown role(s): ${unknown.join(", ") || "(none)"}`);
    }

    return (req, res, next) => {
        if (!req.user) {
            throw new apiError(401, "Unauthorized");
        }
        if (!allowedRoles.includes(req.user.role)) {
            throw new apiError(403, `Access forbidden: role '${req.user.role}' cannot access this resource`);
        }
        next();
    };
};
