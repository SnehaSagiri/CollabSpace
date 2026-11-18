const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadRoot = path.join(
  __dirname,
  "..",
  "uploads",
  "projects"
);

if (!fs.existsSync(uploadRoot)) {
  fs.mkdirSync(uploadRoot, {
    recursive: true,
  });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const projectId = req.params.projectId;

    const projectFolder = path.join(
      uploadRoot,
      projectId
    );

    fs.mkdirSync(projectFolder, {
      recursive: true,
    });

    cb(null, projectFolder);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(
      file.originalname
    );

    const uniqueName =
      `${Date.now()}-${Math.round(Math.random() * 1e9)}` +
      extension;

    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,

  limits: {
    fileSize: 25 * 1024 * 1024,
  },

  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = [
      // Images
      "image/jpeg",
      "image/png",
      "image/gif",
      "image/webp",
      "image/svg+xml",

      // Documents
      "application/pdf",
      "text/plain",
      "text/csv",

      // JSON
      "application/json",

      // ZIP
      "application/zip",
      "application/x-zip-compressed",

      // Common code
      "text/javascript",
      "application/javascript",
      "text/css",
      "text/html",

      // Generic binary files
      "application/octet-stream",
    ];

    const allowedExtensions =
      /\.(js|jsx|ts|tsx|css|html|json|py|java|c|cpp|h|hpp|md|txt|csv|xml|yml|yaml|sql)$/i;

    if (
      allowedMimeTypes.includes(file.mimetype) ||
      allowedExtensions.test(file.originalname)
    ) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "This file type is not supported."
        )
      );
    }
  },
});

module.exports = upload;