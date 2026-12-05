const express = require("express");
const router = express.Router();

const projectController = require("../controllers/projectController");
const authMiddleware = require("../middleware/authMiddleware");

const User = require("../models/User");
const upload = require("../middleware/uploadMiddleware");

const {
  requireProjectRole,
} = require("../middleware/projectRoleMiddleware");
// ----------------- ACTIVITY ROUTES -----------------

router.get(
  "/:projectId/activities",
  authMiddleware,
  projectController.getProjectActivities
);


// ----------------- TASK ROUTES -----------------

router.get(
  "/:projectId/tasks",
  authMiddleware,
  projectController.getTasks
);
router.post(
  "/:projectId/tasks",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.createTask
);

router.put(
  "/tasks/:taskId",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.updateTask
);

router.delete(
  "/tasks/:taskId",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.deleteTask
);

// ----------------- CHAT ROUTES -----------------

router.get(
  "/:projectId/chat",
  authMiddleware,
  projectController.getChatMessages
);

router.post(
  "/:projectId/chat",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.sendChatMessage
);

router.put(
  "/chat/:messageId",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.editChatMessage
);

router.delete(
  "/chat/:messageId",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.deleteChatMessage
);

// ----------------- PROJECT ROUTES -----------------

router.post(
  "/",
  authMiddleware,
  projectController.createProject
);

router.get(
  "/",
  authMiddleware,
  projectController.getUserProjects
);

router.delete(
  "/:projectId",
  authMiddleware,
  projectController.deleteProject
);

router.get(
  "/:projectId/users/search",
  authMiddleware,
  projectController.searchUsersByUsername
);

router.post(
  "/:projectId/add-member",
  authMiddleware,
  projectController.addMember
);

router.delete(
  "/:projectId/members/:memberId",
  authMiddleware,
  projectController.removeMember
);

router.get(
  "/:projectId/roles",
  authMiddleware,
  projectController.getProjectRoles
);

router.put(
  "/:projectId/members/:memberId/role",
  authMiddleware,
  projectController.updateMemberRole
);

router.post(
  "/:projectId/regenerate-code",
  authMiddleware,
  projectController.regenerateInviteCode
);

// ----------------- FILE ROUTES -----------------


router.get(
  "/:projectId/files",
  authMiddleware,
  projectController.getFiles
);

router.post(
  "/:projectId/files",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.addFile
);

router.put(
  "/files/:fileId",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.updateFile
);

router.delete(
  "/files/:fileId",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.deleteFile
);

router.post(
  "/:projectId/upload",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  upload.array("files", 20),
  projectController.uploadFiles
);
router.get(
  "/files/:fileId/download",
  authMiddleware,
  projectController.downloadFile
);

router.get(
  "/files/:fileId/preview",
  authMiddleware,
  projectController.previewFile
);

router.get(
  "/files/:fileId/history",
  authMiddleware,
  projectController.getFileHistory
);

router.get(
  "/files/:fileId/versions/:versionId",
  authMiddleware,
  projectController.getFileVersion
);

router.post(
  "/files/:fileId/restore/:versionId",
  authMiddleware,
  requireProjectRole("Owner", "Admin", "Editor"),
  projectController.restoreFileVersion
);
// ----------------- USER ROUTES -----------------

router.post("/users", authMiddleware, async (req, res) => {
  try {
    const { userIds } = req.body;

    if (!userIds || !Array.isArray(userIds)) {
      return res
        .status(400)
        .json({ message: "Invalid userIds array" });
    }

    const users = await User.find({
      _id: { $in: userIds }
    }).select("_id name");

    res.json(users);

  } catch (err) {
    console.error(err);

    res.status(500).json({
      message: "Error fetching users"
    });
  }
});

router.get("/all", authMiddleware, async (req, res) => {
  try {
    const users = await User.find()
      .select("_id name");

    res.json(users);

  } catch (err) {
    console.error(err);

    res.status(500).json({
      message: "Error fetching users"
    });
  }
});

router.put(
  "/:projectId/complete",
  authMiddleware,
  projectController.completeProject
);

router.get(
  "/:projectId/download",
  authMiddleware,
  projectController.downloadProjectZip
);

router.put(
  "/:projectId/reopen",
  authMiddleware,
  projectController.reopenProject
);



// ----------------- JOIN PROJECT -----------------

router.post(
  "/join",
  authMiddleware,
  projectController.joinProjectByCode
);

module.exports = router;