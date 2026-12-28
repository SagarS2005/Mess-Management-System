import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import attendanceRoutes from "./routes/attendance.routes.js";
import menuRoutes from "./routes/menu.routes.js";
import complaintRoutes from "./routes/complaint.routes.js";
import wastageRoutes from "./routes/wastage.routes.js";
import billingRoutes from "./routes/billing.routes.js";

import prisma from "./config/prisma.js";
import { errorHandler } from "./middlewares/errorHandler.js";

const app = express();
const isProd = process.env.NODE_ENV === "production";

// Browsers reject "Access-Control-Allow-Origin: *" together with credentials, so use explicit origins.
const DEFAULT_ORIGIN = "http://localhost:5173";
let allowedOrigins = (process.env.CORS_ORIGIN || DEFAULT_ORIGIN)
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
if (allowedOrigins.includes("*")) {
    console.warn(`CORS_ORIGIN='*' is incompatible with cookie auth; using ${DEFAULT_ORIGIN}. Set explicit origins.`);
    allowedOrigins = [DEFAULT_ORIGIN];
}

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

// Local-disk fallback for complaint photos (only used when Cloudinary isn't configured).
if (!isProd) {
    app.use("/uploads", express.static("uploads"));
}

const checkDatabaseHealth = async (req, res) => {
    try {
        const rows = await prisma.$queryRaw`SELECT NOW() AS current_time`;
        return res.status(200).json({
            success: true,
            message: "Mess Management Backend & Neon DB are healthy and connected",
            databaseTime: rows[0]?.current_time ?? new Date()
        });
    } catch (error) {
        console.error("Health check error:", error);
        return res.status(503).json({
            success: false,
            message: "Database connection failed",
            ...(!isProd && { error: error.message })
        });
    }
};

app.get("/", checkDatabaseHealth);
app.get("/api/health", checkDatabaseHealth);

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/attendance", attendanceRoutes);
app.use("/api/v1/menu", menuRoutes);
app.use("/api/v1/complaints", complaintRoutes);
app.use("/api/v1/wastage", wastageRoutes);
app.use("/api/v1/billing", billingRoutes);

app.use((req, res) => {
    res.status(404).json({ success: false, message: `Endpoint ${req.originalUrl} not found` });
});

app.use(errorHandler);

export { app };
