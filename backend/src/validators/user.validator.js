import { z } from "zod";

const emailField = z.string().trim().toLowerCase().email("Please provide a valid email address");

// Public registration ALWAYS creates a STUDENT. `role` is not accepted (zod strips unknown keys),
// so nobody can self-register as MANAGER / WARDEN / ACCOUNTS. Create staff with scripts/create-staff.js.
export const registerSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    email: emailField,
    password: z.string().min(8, "Password must be at least 8 characters long").max(72),
    roomNo: z.string().trim().max(20).optional()
});

export const loginSchema = z.object({
    email: emailField,
    password: z.string().min(1, "Password is required").max(72)
});

export const updateProfileSchema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    roomNo: z.string().trim().max(20).optional()
});
