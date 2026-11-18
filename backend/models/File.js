const mongoose = require("mongoose");

const fileSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },

    fileName: {
      type: String,
      required: true,
      trim: true,
    },

    path: {
      type: String,
      required: true,
      trim: true,
    },

    // Used for code/text files
    content: {
      type: String,
      default: "",
    },

    language: {
      type: String,
      default: "plaintext",
    },

    // Original MIME type
    mimeType: {
      type: String,
      default: "text/plain",
    },

    // Size in bytes
    size: {
      type: Number,
      default: 0,
    },

    // True for images, PDFs, ZIPs, etc.
    isBinary: {
      type: Boolean,
      default: false,
    },

    // Actual stored file location for binary uploads
    storagePath: {
      type: String,
      default: null,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

fileSchema.index(
  { projectId: 1, path: 1 },
  { unique: true }
);

module.exports = mongoose.model("File", fileSchema);