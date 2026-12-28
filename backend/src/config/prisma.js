import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import dotenv from "dotenv";
import pg from "pg";
const { Pool } = pg;
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

// Load .env from project root (one level above backend/)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: resolve(__dirname, "../../../.env") });
dotenv.config({ path: resolve(__dirname, "../../.env") });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("ERROR: DATABASE_URL is not defined in environment variables!");
  process.exit(1);
}

// Neon serverless – generous timeouts so cold-start wakeup succeeds
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 25000,
  idleTimeoutMillis: 30000,
  max: 10,
  keepAlive: true,
});

pool.on("error", (err) => {
  console.warn("DB pool idle socket refreshed:", err.message);
});

const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Verify connection on startup
prisma
  .$queryRaw`SELECT 1`
  .then(() => console.log("Database connected successfully with Prisma"))
  .catch((err) => console.error("Database connection check failed:", err.message));

export default prisma;
