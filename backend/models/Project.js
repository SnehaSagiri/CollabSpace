
const mongoose = require("mongoose");
const shortid = require("shortid");

const memberRoleSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["Admin", "Editor", "Viewer"],
      default: "Editor",
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },

  description: String,

  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },

  // Keep the existing members array for compatibility.
  members: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  ],

  // Store roles separately from the existing members array.
  // The owner is not stored here; the owner always has the Owner role.
  memberRoles: {
    type: [memberRoleSchema],
    default: [],
  },

  status: {
    type: String,
    enum: ["in-progress", "completed"],
    default: "in-progress",
  },

  inviteCode: {
    type: String,
    unique: true,
    default: shortid.generate,
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Project", projectSchema);
