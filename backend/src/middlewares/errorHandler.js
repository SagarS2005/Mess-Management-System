import { apiError } from "../utils/apiError.js";

const isProd = () => process.env.NODE_ENV === "production";

const CONNECTION_CODES = new Set(["P1001", "P1002", "P1008", "P1017"]);
const CONNECTION_HINTS = [
    "can't reach database",
    "connection terminated",
    "connection timeout",
    "timeout exceeded when trying to connect",
    "econnreset",
    "econnrefused",
    "etimedout"
];

const looksLikeConnectionError = (err) => {
    const msg = String(err?.message || "").toLowerCase();
    return (
        err?.name === "PrismaClientInitializationError" ||
        CONNECTION_CODES.has(err?.code) ||
        CONNECTION_HINTS.some((h) => msg.includes(h))
    );
};

const mapError = (err) => {
    if (err instanceof apiError) {
        return { statusCode: err.statusCode, message: err.message, errors: err.errors };
    }
    if (err?.type === "entity.parse.failed") {
        return { statusCode: 400, message: "Malformed JSON body" };
    }
    if (err?.type === "entity.too.large") {
        return { statusCode: 413, message: "Request body too large" };
    }
    if (err?.name === "MulterError") {
        return {
            statusCode: 400,
            message: err.code === "LIMIT_FILE_SIZE" ? "Image must be 5MB or smaller" : err.message
        };
    }
    if (err?.code === "INVALID_FILE_TYPE") {
        return { statusCode: 400, message: err.message };
    }
    if (err?.name === "PrismaClientKnownRequestError" || /^P\d{4}$/.test(err?.code || "")) {
        if (CONNECTION_CODES.has(err.code)) {
            return { statusCode: 503, message: "Database is temporarily unreachable. Please retry." };
        }
        switch (err.code) {
            case "P2002":
                return { statusCode: 409, message: "A record with these details already exists" };
            case "P2025":
                return { statusCode: 404, message: "Record not found" };
            case "P2003":
                return { statusCode: 400, message: "Referenced record does not exist" };
            case "P2000":
                return { statusCode: 400, message: "A value is too long for its field" };
            default:
                return { statusCode: 500, message: "Database error" };
        }
    }
    if (err?.name === "PrismaClientValidationError") {
        return { statusCode: 400, message: "Invalid request data" };
    }
    if (looksLikeConnectionError(err)) {
        return { statusCode: 503, message: "Database is temporarily unreachable. Please retry." };
    }
    return { statusCode: 500, message: "Internal Server Error" };
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    const { statusCode, message, errors } = mapError(err);

    if (statusCode >= 500) {
        console.error(`[${req.method} ${req.originalUrl}]`, err);
    }

    return res.status(statusCode).json({
        success: false,
        statusCode,
        message,
        errors: errors || [],
        // In development, expose the real underlying message so problems like the
        // "Invalid prisma.user.findUnique() invocation" error can be diagnosed.
        ...(!isProd() && statusCode >= 400 && err?.message !== message && { detail: err?.message }),
        ...(!isProd() && statusCode >= 500 && { stack: err?.stack })
    });
};
