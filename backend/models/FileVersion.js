const mongoose = require("mongoose");

const fileVersionSchema = new mongoose.Schema(
  {
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "File",
      required: true,
    },

    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },

    // Complete snapshot of the file at this point in time
    content: {
      type: String,
      default: "",
    },

    // User who saved this version
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Exact Monaco editor changes
    changes: [
      {
        startLine: Number,
        startColumn: Number,
        endLine: Number,
        endColumn: Number,
        text: String,
      },
    ],

    // What kind of save created this version
    action: {
      type: String,
      enum: ["created", "modified", "restored"],
      default: "modified",
    },

    // If this version was restored from another version
    restoredFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FileVersion",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

fileVersionSchema.index({
  fileId: 1,
  createdAt: -1,
});

module.exports = mongoose.model("FileVersion", fileVersionSchema);