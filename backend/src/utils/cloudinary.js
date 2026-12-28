import { v2 as cloudinary } from "cloudinary";
import fs from "fs";


const isCloudinaryConfigured =
    Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
    Boolean(process.env.CLOUDINARY_API_KEY) &&
    Boolean(process.env.CLOUDINARY_API_SECRET);

if (isCloudinaryConfigured) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });
}

const uploadOnCloudinary = async (localFilePath, folderPath = "mess_uploads") => {
    try {
        if (!localFilePath) return null;

        if (!isCloudinaryConfigured) {
            console.warn(
                "Cloudinary credentials missing in .env. Retaining file in local uploads directory."
            );
            // Return local path as fallback
            return {
                secure_url: `/${localFilePath.replace(/\\/g, "/")}`,
                public_id: localFilePath
            };
        }

        const response = await cloudinary.uploader.upload(localFilePath, {
            resource_type: "auto",
            folder: folderPath
        });

        if (fs.existsSync(localFilePath)) {
            fs.unlinkSync(localFilePath);
        }

        return response;
    } catch (error) {
        console.error("Cloudinary upload error:", error.message);
        if (fs.existsSync(localFilePath)) {
            fs.unlinkSync(localFilePath);
        }
        return null;
    }
};

export { uploadOnCloudinary };
