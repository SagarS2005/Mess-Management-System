import multer from "multer";
import crypto from "crypto";
import path from "path";
import fs from "fs";

const uploadDir = "./uploads";
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_TYPES = new Map([
    ["image/jpeg", ".jpg"],
    ["image/png", ".png"],
    ["image/webp", ".webp"]
]);

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    // Extension comes from the validated MIME type, never from the client's filename.
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${ALLOWED_TYPES.get(file.mimetype)}`)
});

export const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED_TYPES.has(file.mimetype)) {
            const err = new Error("Only JPEG, PNG or WebP images are allowed");
            err.code = "INVALID_FILE_TYPE";
            return cb(err);
        }
        cb(null, true);
    }
});
