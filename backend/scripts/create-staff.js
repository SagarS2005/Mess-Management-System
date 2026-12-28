// Staff accounts can no longer self-register. Create them here:
//   node scripts/create-staff.js "Asha Rao" asha@college.edu 'StrongPass123' WARDEN
import "dotenv/config";
import bcrypt from "bcrypt";
import prisma from "../src/config/prisma.js";
import { ROLES } from "../src/utils/constants.js";

const [name, rawEmail, password, role] = process.argv.slice(2);
const staffRoles = [ROLES.MANAGER, ROLES.WARDEN, ROLES.ACCOUNTS];

if (!name || !rawEmail || !password || !staffRoles.includes(role)) {
    console.error(`Usage: node scripts/create-staff.js "<name>" <email> <password> <${staffRoles.join("|")}>`);
    process.exit(1);
}
if (password.length < 8) {
    console.error("Password must be at least 8 characters");
    process.exit(1);
}

const email = rawEmail.trim().toLowerCase();

try {
    const user = await prisma.user.create({
        data: { name: name.trim(), email, passwordHash: await bcrypt.hash(password, 10), role },
        select: { id: true, name: true, email: true, role: true }
    });
    console.log("Created:", user);
} catch (err) {
    console.error(err.code === "P2002" ? `A user with email ${email} already exists` : err.message);
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
