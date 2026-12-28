import prisma from "../config/prisma.js";
import { apiError } from "../utils/apiError.js";
import { apiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const getProfile = asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            roomNo: true,
            createdAt: true,
            attendances: {
                take: 10,
                orderBy: { date: "desc" }
            },
            bills: {
                take: 5,
                orderBy: { year: "desc" }
            }
        }
    });

    if (!user) {
        throw new apiError(404, "User not found");
    }

    return res.status(200).json(new apiResponse(200, user, "User profile retrieved"));
});

export const updateProfile = asyncHandler(async (req, res) => {
    const { name, roomNo } = req.body;

    const updatedUser = await prisma.user.update({
        where: { id: req.user.id },
        data: {
            ...(name && { name }),
            ...(roomNo !== undefined && { roomNo })
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            roomNo: true,
            createdAt: true
        }
    });

    return res.status(200).json(new apiResponse(200, updatedUser, "Profile updated successfully"));
});

export const getAllStudents = asyncHandler(async (req, res) => {
    const students = await prisma.user.findMany({
        where: { role: "STUDENT" },
        select: {
            id: true,
            name: true,
            email: true,
            roomNo: true,
            createdAt: true
        },
        orderBy: { name: "asc" }
    });

    return res.status(200).json(new apiResponse(200, students, "Students list retrieved"));
});
