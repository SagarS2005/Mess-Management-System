import bcrypt from "bcrypt";
import prisma from "../config/prisma.js";
import { apiError } from "../utils/apiError.js";
import { apiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ROLES } from "../utils/constants.js";
import { signAccessToken } from "../utils/jwt.js";
import { clearFailedLogins, recordFailedLogin } from "../middlewares/rateLimit.js";

const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const baseCookie = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax"
};

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const publicUser = (u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    roomNo: u.roomNo,
    createdAt: u.createdAt
});

export const register = asyncHandler(async (req, res) => {
    const { name, email, password, roomNo } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
        throw new apiError(409, "User with this email already exists");
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
        data: {
            name,
            email,
            passwordHash,
            role: ROLES.STUDENT, // never taken from the request
            roomNo: roomNo || null
        },
        select: { id: true, name: true, email: true, role: true, roomNo: true, createdAt: true }
    });

    const token = signAccessToken(user);

    return res
        .status(201)
        .cookie("accessToken", token, { ...baseCookie, maxAge: COOKIE_MAX_AGE })
        .json(new apiResponse(201, { user, token }, "User registered successfully"));
});

export const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    const isPasswordValid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !isPasswordValid) {
        recordFailedLogin(req);
        throw new apiError(401, "Invalid email or password");
    }

    clearFailedLogins(req);
    const token = signAccessToken(user);

    return res
        .status(200)
        .cookie("accessToken", token, { ...baseCookie, maxAge: COOKIE_MAX_AGE })
        .json(new apiResponse(200, { user: publicUser(user), token }, "Logged in successfully"));
});

export const logout = asyncHandler(async (req, res) => {
    return res
        .status(200)
        .clearCookie("accessToken", baseCookie)
        .json(new apiResponse(200, null, "User logged out successfully"));
});

export const getCurrentUser = asyncHandler(async (req, res) => {
    return res.status(200).json(new apiResponse(200, req.user, "Current user fetched successfully"));
});
