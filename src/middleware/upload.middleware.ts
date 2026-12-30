import multer from "multer";
import path from "path";
import crypto from "crypto";

const allowedMimeTypes = ["application/pdf", "image/jpeg", "image/png"];

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, "uploads/reports");
  },

  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${crypto.randomUUID()}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const allowedExtensions = [".pdf", ".jpg", ".jpeg", ".png"];

    if (
      !allowedExtensions.includes(extension) ||
      !allowedMimeTypes.includes(file.mimetype)
    ) {
      return callback(
        new Error("Only PDF, JPG, JPEG and PNG files are allowed"),
      );
    }

    callback(null, true);
  },
});

export default upload;
