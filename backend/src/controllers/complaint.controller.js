import fs from "fs";
import prisma from "../config/prisma.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { apiError } from "../utils/apiError.js";
import { apiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { COMPLAINT_STATUSES } from "../utils/constants.js";
import { parseId, requireText } from "../utils/parse.js";

const discardUpload = (file) => {
    if (file?.path) fs.unlink(file.path, () => {});
};

// 1. Student submits a complaint with optional photo proof
export const submitComplaint = asyncHandler(async (req, res) => {
    let category;
    let title;
    let description;
    try {
        category = requireText(req.body.category, "category", 50);
        title = requireText(req.body.title, "title", 120);
        description = requireText(req.body.description, "description", 2000);
    } catch (err) {
        discardUpload(req.file); // don't leave orphaned uploads behind
        throw err;
    }

    let photoUrl = null;
    if (req.file) {
        const uploadResult = await uploadOnCloudinary(req.file.path, "mess_complaints");
        if (uploadResult) photoUrl = uploadResult.secure_url;
    }

    const complaint = await prisma.complaint.create({
        data: { userId: req.user.id, category, title, description, photoUrl, status: "PENDING" },
        include: { user: { select: { name: true, roomNo: true, email: true } } }
    });

    return res.status(201).json(new apiResponse(201, complaint, "Complaint submitted successfully"));
});

// 2. Student views their complaints
export const getMyComplaints = asyncHandler(async (req, res) => {
    const complaints = await prisma.complaint.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: "desc" }
    });

    return res.status(200).json(new apiResponse(200, complaints, "My complaints retrieved"));
});

// 3. Warden / Manager views all complaints
export const getAllComplaints = asyncHandler(async (req, res) => {
    const { status, category } = req.query;
    const where = {};
    if (status) where.status = status;
    if (category) where.category = category;

    const complaints = await prisma.complaint.findMany({
        where,
        include: { user: { select: { id: true, name: true, roomNo: true, email: true } } },
        orderBy: { createdAt: "desc" }
    });

    return res.status(200).json(new apiResponse(200, complaints, "Complaints list retrieved"));
});

// 4. Warden / Manager updates a complaint
export const updateComplaintStatus = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { status, wardenRemark } = req.body;

    if (!COMPLAINT_STATUSES.includes(status)) {
        throw new apiError(400, `Status must be one of ${COMPLAINT_STATUSES.join(", ")}`);
    }
    if (wardenRemark !== undefined && (typeof wardenRemark !== "string" || wardenRemark.length > 1000)) {
        throw new apiError(400, "wardenRemark must be text of at most 1000 characters");
    }

    const updated = await prisma.complaint.update({
        where: { id }, // a missing id surfaces as 404 via the error handler (P2025)
        data: {
            status,
            wardenRemark: wardenRemark || undefined,
            resolvedAt: status === "RESOLVED" ? new Date() : null
        }
    });

    return res.status(200).json(new apiResponse(200, updated, `Complaint marked as ${status}`));
});
