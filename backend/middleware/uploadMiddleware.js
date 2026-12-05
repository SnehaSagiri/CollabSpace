
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const mongoose = require("mongoose");

const uploadRoot = path.resolve(
  __dirname,
  "..",
  "uploads",
  "projects"
);

if (!fs.existsSync(uploadRoot)) {
  fs.mkdirSync(uploadRoot, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      const projectId = req.params.projectId;

      // Validate MongoDB project ID before creating a folder.
      if (!mongoose.Types.ObjectId.isValid(projectId)) {
        return cb(new Error("Invalid project ID"));
      }

      const projectFolder = path.resolve(uploadRoot, projectId);

      // Ensure the destination stays inside the upload root.
      if (!projectFolder.startsWith(uploadRoot + path.sep)) {
        return cb(new Error("Invalid upload destination"));
      }

      fs.mkdirSync(projectFolder, { recursive: true });

      cb(null, projectFolder);
    } catch (error) {
      cb(error);
    }
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const uniqueName =
      `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`;

    cb(null, uniqueName);
  },
});

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/json",
  "application/zip",
  "application/x-zip-compressed",
  "text/javascript",
  "application/javascript",
  "text/css",
  "text/html",
  "application/octet-stream",
];

const allowedExtensions =
  /\.(jpg|jpeg|png|gif|webp|svg|pdf|zip|js|jsx|ts|tsx|css|html|json|py|java|c|cpp|h|hpp|md|txt|csv|xml|yml|yaml|sql)$/i;

const upload = multer({
  storage,

  limits: {
    fileSize: 50 * 1024 * 1024,
    files: 20,
  },

  fileFilter: (req, file, cb) => {
    const hasAllowedMimeType = allowedMimeTypes.includes(file.mimetype);
    const hasAllowedExtension = allowedExtensions.test(file.originalname);

    if (hasAllowedMimeType || hasAllowedExtension) {
      return cb(null, true);
    }

    cb(new Error("This file type is not supported."));
  },
});

module.exports = upload;
