const mongoose = require("mongoose");
const Project = require("../models/Project");
const File = require("../models/File");
const Task = require("../models/Task");
const ChatMessage = require("../models/ChatMessage");

const getUserRole = (project, userId) => {
  const idOf = (value) =>
    value?._id ? value._id.toString() : value?.toString();

  const currentUserId = idOf(userId);

  if (idOf(project.owner) === currentUserId) {
    return "Owner";
  }

  const isMember = (project.members || []).some(
    (member) => idOf(member) === currentUserId
  );

  if (!isMember) return null;

  const roleEntry = (project.memberRoles || []).find(
    (entry) => idOf(entry.user) === currentUserId
  );

  return roleEntry?.role || "Editor";
};

const requireProjectRole = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      let projectId = req.params.projectId;

      // Resolve the project ID for routes using resource IDs.
      if (!projectId && req.params.fileId) {
        const file = await File.findById(req.params.fileId);
        if (!file) {
          return res.status(404).json({ message: "File not found" });
        }
        projectId = file.projectId;
      }

      if (!projectId && req.params.taskId) {
        const task = await Task.findById(req.params.taskId);
        if (!task) {
          return res.status(404).json({ message: "Task not found" });
        }
        projectId = task.projectId;
      }

      if (!projectId && req.params.messageId) {
        const message = await ChatMessage.findById(req.params.messageId);
        if (!message) {
          return res.status(404).json({ message: "Message not found" });
        }
        projectId = message.projectId;
      }

      if (!projectId) {
        return res.status(400).json({
          message: "Project ID could not be determined",
        });
      }

      if (!mongoose.Types.ObjectId.isValid(projectId)) {
  return res.status(400).json({
    message: "Invalid project ID",
  });
}

      const project = await Project.findById(projectId);

      if (!project) {
        return res.status(404).json({
          message: "Project not found",
        });
      }

      const role = getUserRole(project, req.user.id || req.user._id);

      if (!role) {
        return res.status(403).json({
          message: "You are not a member of this project",
        });
      }

      if (!allowedRoles.includes(role)) {
        return res.status(403).json({
          message: "Your project role does not allow this action",
          role,
        });
      }

      req.project = project;
      req.projectRole = role;

      next();
    } catch (error) {
      console.error("Project role middleware error:", error);
      res.status(500).json({
        message: "Unable to verify project permissions",
      });
    }
  };
};

module.exports = {
  getUserRole,
  requireProjectRole,
};
