const mongoose = require("mongoose");
const shortid = require("shortid"); // lightweight package to generate unique codes

const projectSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: String,
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  status: {
    type: String,
    enum: ["in-progress", "completed"],
    default: "in-progress",
  },
  inviteCode: { type: String, unique: true, default: shortid.generate }, // generate automatically
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Project", projectSchema);