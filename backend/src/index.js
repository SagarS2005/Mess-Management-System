// Must be the first import: ES imports are hoisted, so a later dotenv.config() runs too late.
import "dotenv/config";

import { app } from "./app.js";
import prisma from "./config/prisma.js";
import { startAttendanceResetJob } from "./jobs/attendanceReset.js";

const PORT = process.env.PORT || 5000;

process.on("unhandledRejection", (reason) => {
    console.error("Unhandled promise rejection:", reason);
});

async function startServer() {
    try {
        await prisma.$connect();
        console.log("Database connected successfully with Prisma");

        const resetTask = startAttendanceResetJob();

        const server = app.listen(PORT, () => {
            console.log(`Server running at: http://localhost:${PORT}`);
        });

        const shutdown = async () => {
            resetTask?.stop();
            server.close();
            await prisma.$disconnect();
            process.exit(0);
        };
        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);
    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
}

startServer();
