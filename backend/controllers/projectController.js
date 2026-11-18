const Project = require("../models/Project");
const User = require("../models/User");
const File = require("../models/File");
const FileVersion = require("../models/FileVersion");
const Task = require("../models/Task");
const ChatMessage = require("../models/ChatMessage");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const archiver = require("archiver");

// ----------------- CREATE PROJECT -----------------

exports.createProject = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({
        message: "Project name is required"
      });
    }

    const inviteCode = crypto.randomBytes(4).toString("hex");

    const newProject = new Project({
      name,
      description,
      owner: req.user.id,
      members: [req.user.id],
      inviteCode,
    });

    await newProject.save();

    res.status(201).json(newProject);

  } catch (err) {
    console.error("Error creating project:", err);

    res.status(500).json({
      message: "Error creating project"
    });
  }
};


// ----------------- GET USER PROJECTS -----------------

exports.getUserProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [
        { owner: req.user.id },
        { members: req.user.id }
      ]
    }).populate("owner", "name");

    const projectsWithOwnerName = projects.map((p) => ({
      _id: p._id.toString(),
      name: p.name,
      description: p.description,
      owner: p.owner._id.toString(),
      ownerName: p.owner.name || "Unknown",
      members: p.members.map((m) => m.toString()),
      inviteCode: p.inviteCode,
      status: p.status || "in-progress",
    }));

    res.json(projectsWithOwnerName);

  } catch (err) {
    console.error("Error fetching projects:", err);

    res.status(500).json({
      message: "Error fetching projects"
    });
  }
};


// ----------------- DELETE PROJECT -----------------

exports.deleteProject = async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found"
      });
    }

    if (project.owner.toString() !== req.user.id) {
      return res.status(403).json({
        message: "Not authorized"
      });
    }

    await Project.findByIdAndDelete(projectId);

    res.json({
      message: "Project deleted successfully"
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      message: "Error deleting project"
    });
  }
};


// ----------------- ADD MEMBER -----------------

exports.addMember = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { memberId } = req.body;

    if (!memberId) {
      return res.status(400).json({
        message: "Member ID is required"
      });
    }

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found"
      });
    }

    // Only the project owner can add members
    if (project.owner.toString() !== req.user.id) {
      return res.status(403).json({
        message: "Not authorized"
      });
    }

    if (!project.members.includes(memberId)) {
      project.members.push(memberId);
    }

    await project.save();

    res.json({
      message: "Member added successfully"
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      message: "Error adding member"
    });
  }
};


// ----------------- REMOVE MEMBER -----------------

exports.removeMember = async (req, res) => {
  try {
    const { projectId, memberId } = req.params;

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found"
      });
    }

    // Only the project owner can remove members
    if (project.owner.toString() !== req.user.id) {
      return res.status(403).json({
        message: "Only the project owner can remove members"
      });
    }

    // Owner cannot remove themselves
    if (project.owner.toString() === memberId) {
      return res.status(400).json({
        message: "Project owner cannot be removed"
      });
    }

    // Check whether the user is actually a member
    if (
      !project.members.some(
        (member) => member.toString() === memberId
      )
    ) {
      return res.status(404).json({
        message: "User is not a member of this project"
      });
    }

    project.members = project.members.filter(
      (member) => member.toString() !== memberId
    );

    await project.save();

    res.json({
      message: "Member removed successfully"
    });

  } catch (err) {
    console.error("Error removing member:", err);

    res.status(500).json({
      message: "Error removing member"
    });
  }
};


// ----------------- JOIN PROJECT BY INVITE CODE -----------------

exports.joinProjectByCode = async (req, res) => {
  try {
    const { inviteCode } = req.body;
    const userId = req.user.id;

    if (!inviteCode) {
      return res.status(400).json({
        message: "Invite code required"
      });
    }

    const project = await Project.findOne({ inviteCode });

    if (!project) {
      return res.status(404).json({
        message: "Invalid invite code"
      });
    }

    if (
      project.members.includes(userId) ||
      project.owner.toString() === userId
    ) {
      return res.status(400).json({
        message: "You are already part of this project"
      });
    }

    project.members.push(userId);

    await project.save();

    res.status(200).json({
      message: "Successfully joined the project",
      project
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      message: "Server error"
    });
  }
};


// ----------------- REGENERATE INVITE CODE -----------------

exports.regenerateInviteCode = async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found"
      });
    }

    if (project.owner.toString() !== req.user.id) {
      return res.status(403).json({
        message: "Only owner can regenerate code"
      });
    }

    project.inviteCode =
      crypto.randomBytes(4).toString("hex");

    await project.save();

    res.json({
      inviteCode: project.inviteCode
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      message: "Server error"
    });
  }
};


// ----------------- FILE ROUTES -----------------

// Check whether the logged-in user belongs to the project
const checkProjectAccess = async (projectId, userId) => {
  const project = await Project.findById(projectId);

  if (!project) {
    return {
      project: null,
      hasAccess: false
    };
  }

  const isOwner = project.owner.toString() === userId;

  const isMember = project.members.some(
    (member) => member.toString() === userId
  );

  return {
    project,
    hasAccess: isOwner || isMember
  };
};


// ----------------- ADD FILE -----------------

exports.addFile = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { fileName, path, content, language } = req.body;

    if (!fileName) {
      return res.status(400).json({
        message: "File name is required"
      });
    }

    const access = await checkProjectAccess(
      projectId,
      req.user.id
    );

    if (!access.project) {
      return res.status(404).json({
        message: "Project not found"
      });
    }

    if (!access.hasAccess) {
      return res.status(403).json({
        message: "You are not a member of this project"
      });
    }

    const filePath = path || fileName;

    // Prevent duplicate files
    const existingFile = await File.findOne({
      projectId,
      path: filePath
    });

    if (existingFile) {
      return res.status(409).json({
        message: "A file with this path already exists"
      });
    }

    const newFile = new File({
      projectId,
      fileName,
      path: filePath,
      content: content || "",
      language: language || "plaintext",
      createdBy: req.user.id,
    });

    await newFile.save();

    res.status(201).json(newFile);

  } catch (err) {
    console.error("Error creating file:", err);

    res.status(500).json({
      message: "Error creating file"
    });
  }
};


// ----------------- GET FILES -----------------

exports.getFiles = async (req, res) => {
  try {
    const { projectId } = req.params;

    const access = await checkProjectAccess(
      projectId,
      req.user.id
    );

    if (!access.project) {
      return res.status(404).json({
        message: "Project not found"
      });
    }

    if (!access.hasAccess) {
      return res.status(403).json({
        message: "You are not a member of this project"
      });
    }

    const files = await File.find({
      projectId
    }).sort({
      path: 1
    });

    res.json(files);

  } catch (err) {
    console.error("Error fetching files:", err);

    res.status(500).json({
      message: "Error fetching files"
    });
  }
};


// ----------------- UPDATE FILE -----------------

exports.updateFile = async (req, res) => {
  try {
    const { fileId } = req.params;

    const {
      content,
      fileName,
      path,
      language,
      changes = [],
      action = "modified",
      restoredFrom = null,
    } = req.body;

    const file = await File.findById(fileId);

    if (!file) {
      return res.status(404).json({
        message: "File not found",
      });
    }

    const access = await checkProjectAccess(
      file.projectId,
      req.user.id
    );

    if (!access.project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    if (!access.hasAccess) {
      return res.status(403).json({
        message: "You are not a member of this project",
      });
    }

    /*
      Only create a version when the code actually changes.
    */
    if (
      content !== undefined &&
      content !== file.content
    ) {
      await FileVersion.create({
        fileId: file._id,
        projectId: file.projectId,
        content,
        editedBy: req.user.id,
        changes,
        action,
        restoredFrom,
      });

      file.content = content;
    }

    if (fileName !== undefined) {
      file.fileName = fileName;
    }

    if (path !== undefined) {
      file.path = path;
    }

    if (language !== undefined) {
      file.language = language;
    }

    file.updatedAt = new Date();

    await file.save();

    const updatedFile = await File.findById(file._id)
      .populate("createdBy", "name");

    res.json(updatedFile);

  } catch (err) {
    console.error("Error updating file:", err);

    res.status(500).json({
      message: "Error updating file",
    });
  }
};

// ----------------- GET FILE VERSION HISTORY -----------------

exports.getFileHistory = async (req, res) => {
  try {
    const { fileId } = req.params;

    const file = await File.findById(fileId);

    if (!file) {
      return res.status(404).json({
        message: "File not found",
      });
    }

    const access = await checkProjectAccess(
      file.projectId,
      req.user.id
    );

    if (!access.project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    if (!access.hasAccess) {
      return res.status(403).json({
        message: "You are not a member of this project",
      });
    }

    const versions = await FileVersion.find({
      fileId,
    })
      .populate("editedBy", "name email")
      .sort({ createdAt: -1 });

    res.json(versions);

  } catch (err) {
    console.error("Error fetching file history:", err);

    res.status(500).json({
      message: "Error fetching file history",
    });
  }
};


// ----------------- GET SINGLE FILE VERSION -----------------

exports.getFileVersion = async (req, res) => {
  try {
    const { fileId, versionId } = req.params;

    const file = await File.findById(fileId);

    if (!file) {
      return res.status(404).json({
        message: "File not found",
      });
    }

    const access = await checkProjectAccess(
      file.projectId,
      req.user.id
    );

    if (!access.project || !access.hasAccess) {
      return res.status(403).json({
        message: "You do not have access to this file",
      });
    }

    const version = await FileVersion.findOne({
      _id: versionId,
      fileId,
    }).populate("editedBy", "name email");

    if (!version) {
      return res.status(404).json({
        message: "Version not found",
      });
    }

    res.json(version);

  } catch (err) {
    console.error("Error fetching file version:", err);

    res.status(500).json({
      message: "Error fetching file version",
    });
  }
};


// ----------------- RESTORE FILE VERSION -----------------

exports.restoreFileVersion = async (req, res) => {
  try {
    const { fileId, versionId } = req.params;

    const file = await File.findById(fileId);

    if (!file) {
      return res.status(404).json({
        message: "File not found",
      });
    }

    const access = await checkProjectAccess(
      file.projectId,
      req.user.id
    );

    if (!access.project || !access.hasAccess) {
      return res.status(403).json({
        message: "You do not have access to this file",
      });
    }

    const version = await FileVersion.findOne({
      _id: versionId,
      fileId,
    });

    if (!version) {
      return res.status(404).json({
        message: "Version not found",
      });
    }

    // Save the CURRENT code before replacing it.
    await FileVersion.create({
      fileId: file._id,
      projectId: file.projectId,
      content: file.content,
      editedBy: req.user.id,
      changes: [],
      action: "restored",
      restoredFrom: version._id,
    });

    // Now restore the selected old version.
    file.content = version.content;
    file.updatedAt = new Date();

    await file.save();

    res.json({
      message: "Version restored successfully",
      file,
    });

  } catch (err) {
    console.error("Error restoring file version:", err);

    res.status(500).json({
      message: "Error restoring file version",
    });
  }
};


// ----------------- DELETE FILE -----------------

exports.deleteFile = async (req, res) => {
  try {
    const { fileId } = req.params;

    const file = await File.findById(fileId);

    if (!file) {
      return res.status(404).json({
        message: "File not found"
      });
    }

    const access = await checkProjectAccess(
      file.projectId,
      req.user.id
    );

    if (!access.project) {
      return res.status(404).json({
        message: "Project not found"
      });
    }

    if (!access.hasAccess) {
      return res.status(403).json({
        message: "You are not a member of this project"
      });
    }

    // Delete the physical file if it exists
if (
  file.isBinary &&
  file.storagePath &&
  fs.existsSync(file.storagePath)
) {
  fs.unlinkSync(file.storagePath);
}

await File.findByIdAndDelete(fileId);

res.json({
  message: "File deleted successfully"
});

  } catch (err) {
    console.error("Error deleting file:", err);

    res.status(500).json({
      message: "Error deleting file"
    });
  }
};


// =====================================================
// DOWNLOAD SINGLE FILE
// =====================================================

exports.downloadFile = async (req, res) => {
  try {
    const { fileId } = req.params;

    const file = await File.findById(fileId);

    if (!file) {
      return res.status(404).json({
        message: "File not found",
      });
    }

    const access = await checkProjectAccess(
      file.projectId,
      req.user.id
    );

    if (!access.project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    if (!access.hasAccess) {
      return res.status(403).json({
        message: "You do not have access to this file",
      });
    }

    // Binary file
    if (
      file.isBinary &&
      file.storagePath &&
      fs.existsSync(file.storagePath)
    ) {
      return res.download(
        file.storagePath,
        file.fileName
      );
    }

    // Code/text file
    res.setHeader(
      "Content-Type",
      file.mimeType || "text/plain"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${file.fileName}"`
    );

    return res.send(file.content || "");

  } catch (err) {
    console.error(
      "Error downloading file:",
      err
    );

    res.status(500).json({
      message: "Error downloading file",
    });
  }
};

// =====================================================
// PREVIEW FILE
// =====================================================

exports.previewFile = async (req, res) => {
  try {
    const { fileId } = req.params;

    const file = await File.findById(fileId);

    if (!file) {
      return res.status(404).json({
        message: "File not found",
      });
    }

    const access = await checkProjectAccess(
      file.projectId,
      req.user.id
    );

    if (!access.project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    if (!access.hasAccess) {
      return res.status(403).json({
        message: "You do not have access to this file",
      });
    }

    // Binary files such as images/PDFs
    if (
      file.isBinary &&
      file.storagePath &&
      fs.existsSync(file.storagePath)
    ) {
      res.setHeader(
        "Content-Type",
        file.mimeType ||
          "application/octet-stream"
      );

      return res.sendFile(
        path.resolve(file.storagePath)
      );
    }

    // Text/code files
    res.setHeader(
      "Content-Type",
      file.mimeType || "text/plain"
    );

    return res.send(file.content || "");

  } catch (err) {
    console.error(
      "Error previewing file:",
      err
    );

    res.status(500).json({
      message: "Error previewing file",
    });
  }
};

// =====================================================
// UPLOAD FILES
// =====================================================

// =====================================================
// UPLOAD FILES
// =====================================================

exports.uploadFiles = async (req, res) => {
  try {
    const { projectId } = req.params;

    const access = await checkProjectAccess(
      projectId,
      req.user.id
    );

    if (!access.project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    if (!access.hasAccess) {
      return res.status(403).json({
        message: "You are not a member of this project",
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: "No files were uploaded",
      });
    }

    const uploadedFiles = [];

    for (const uploadedFile of req.files) {
      const safeFileName = path.basename(
        uploadedFile.originalname
      );

      const filePath = safeFileName;

      // Prevent duplicate files
      const existingFile = await File.findOne({
        projectId,
        path: filePath,
      });

      if (existingFile) {
        if (fs.existsSync(uploadedFile.path)) {
          fs.unlinkSync(uploadedFile.path);
        }

        continue;
      }

      const extension = path
        .extname(safeFileName)
        .toLowerCase();

      const languageMap = {
        ".js": "javascript",
        ".jsx": "javascript",
        ".ts": "typescript",
        ".tsx": "typescript",
        ".css": "css",
        ".html": "html",
        ".json": "json",
        ".py": "python",
        ".java": "java",
        ".c": "c",
        ".cpp": "cpp",
        ".h": "c",
        ".hpp": "cpp",
        ".md": "markdown",
        ".sql": "sql",
        ".xml": "xml",
        ".yaml": "yaml",
        ".yml": "yaml",
      };

      const codeExtensions = [
        ".js",
        ".jsx",
        ".ts",
        ".tsx",
        ".css",
        ".html",
        ".json",
        ".py",
        ".java",
        ".c",
        ".cpp",
        ".h",
        ".hpp",
        ".md",
        ".txt",
        ".csv",
        ".xml",
        ".yml",
        ".yaml",
        ".sql",
      ];

      const isCodeFile =
        codeExtensions.includes(extension);

      const language =
        languageMap[extension] || "plaintext";

      let content = "";

      if (isCodeFile) {
        content = fs.readFileSync(
          uploadedFile.path,
          "utf8"
        );

        // Code files are stored in MongoDB
        // so the editor can load them directly.
        fs.unlinkSync(uploadedFile.path);
      }

      const newFile = new File({
        projectId,
        fileName: safeFileName,
        path: filePath,
        content,
        language,
        mimeType:
          uploadedFile.mimetype ||
          "application/octet-stream",
        size: uploadedFile.size,
        isBinary: !isCodeFile,
        storagePath: isCodeFile
          ? null
          : uploadedFile.path,
        createdBy: req.user.id,
      });

      await newFile.save();

      const populatedFile =
        await File.findById(
          newFile._id
        ).populate(
          "createdBy",
          "_id name"
        );

      uploadedFiles.push(
        populatedFile
      );
    }

    res.status(201).json({
      message: "Files uploaded successfully",
      files: uploadedFiles,
    });
  } catch (err) {
    console.error(
      "Error uploading files:",
      err
    );

    res.status(500).json({
      message:
        err.message ||
        "Error uploading files",
    });
  }
};

// ----------------- COMPLETE PROJECT -----------------

exports.completeProject = async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    // Only the project host/owner can complete the project
    if (project.owner.toString() !== req.user.id) {
      return res.status(403).json({
        message: "Only the project host can complete the project.",
      });
    }

    // Prevent completing an already completed project
    if (project.status === "completed") {
      return res.status(400).json({
        message: "Project is already completed.",
      });
    }

    project.status = "completed";

    await project.save();

    res.json({
      message: "Project completed successfully.",
      status: project.status,
    });
  } catch (err) {
    console.error("Error completing project:", err);

    res.status(500).json({
      message: "Error completing project",
    });
  }
};


// ----------------- DOWNLOAD PROJECT ZIP -----------------

exports.downloadProjectZip = async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    // User must be a project member or owner
    const hasAccess =
      project.owner.toString() === req.user.id ||
      project.members.some(
        (member) => member.toString() === req.user.id
      );

    if (!hasAccess) {
      return res.status(403).json({
        message: "You do not have access to this project.",
      });
    }

    // IMPORTANT:
    // Project must be completed before downloading
    if (project.status !== "completed") {
      return res.status(403).json({
        message: "Project must be completed before it can be downloaded.",
      });
    }

   const files = await File.find({
  projectId
})
  .populate("createdBy", "_id name")
  .sort({
    path: 1
  });

    const safeProjectName = project.name
      .replace(/[^a-z0-9-_ ]/gi, "")
      .trim()
      .replace(/\s+/g, "_");

    res.setHeader(
      "Content-Type",
      "application/zip"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeProjectName || "project"}.zip"`
    );

    const archive = archiver("zip", {
      zlib: { level: 9 },
    });

    archive.on("error", (err) => {
      console.error("ZIP creation error:", err);

      if (!res.headersSent) {
        res.status(500).json({
          message: "Failed to create project ZIP.",
        });
      } else {
        res.end();
      }
    });

    archive.pipe(res);

    // Add every project file while preserving its folder structure
    for (const file of files) {
  const safePath = path
    .normalize(file.path || file.fileName)
    .replace(/^(\.\.(\/|\\|$))+/, "");

  if (
    file.isBinary &&
    file.storagePath &&
    fs.existsSync(file.storagePath)
  ) {
    archive.file(file.storagePath, {
      name: safePath,
    });
  } else {
    archive.append(file.content || "", {
      name: safePath,
    });
  }
}

    await archive.finalize();
  } catch (err) {
    console.error("Error downloading project:", err);

    if (!res.headersSent) {
      res.status(500).json({
        message: "Error downloading project.",
      });
    }
  }
};
exports.reopenProject = async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    if (project.owner.toString() !== req.user.id) {
      return res.status(403).json({
        message: "Only the project host can reopen the project.",
      });
    }

    project.status = "in-progress";
    await project.save();

    res.json({
      message: "Project moved back to in-progress.",
      status: project.status,
    });
  } catch (err) {
    console.error("Error reopening project:", err);

    res.status(500).json({
      message: "Error reopening project",
    });
  }
};

// =====================================================
// TASK HELPERS
// =====================================================

const getProjectForUser = async (projectId, userId) => {
  const project = await Project.findById(projectId);

  if (!project) {
    return {
      project: null,
      hasAccess: false,
    };
  }

  const hasAccess =
    project.owner.toString() === userId ||
    project.members.some(
      (member) => member.toString() === userId
    );

  return {
    project,
    hasAccess,
  };
};


// =====================================================
// GET PROJECT TASKS
// =====================================================

exports.getTasks = async (req, res) => {
  try {
    const { projectId } = req.params;

    const { project, hasAccess } =
      await getProjectForUser(
        projectId,
        req.user.id
      );

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message: "Access denied",
      });
    }

    const tasks = await Task.find({
      projectId,
      deleted: false,
    })
      .populate("assignedTo", "_id name")
      .populate("createdBy", "_id name")
      .populate("activity.user", "_id name")
      .sort({ createdAt: -1 });

    res.json(tasks);
  } catch (error) {
    console.error(
      "Error fetching tasks:",
      error
    );

    res.status(500).json({
      message: "Failed to fetch tasks",
      error: error.message,
    });
  }
};


// =====================================================
// CREATE TASK
// =====================================================

exports.createTask = async (req, res) => {
  try {
    const { projectId } = req.params;

    const {
      title,
      description,
      priority,
      assignedTo,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Task title is required.",
      });
    }

    const { project, hasAccess } =
      await getProjectForUser(projectId, req.user.id);

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message: "You do not have access to this project.",
      });
    }

    // ---------------------------------------------
    // Validate assigned user
    // ---------------------------------------------

    if (assignedTo) {
      const isOwner =
        project.owner.toString() === assignedTo;

      const isMember = project.members.some(
        (member) => member.toString() === assignedTo
      );

      if (!isOwner && !isMember) {
        return res.status(400).json({
          message:
            "The assigned user is not a member of this project.",
        });
      }
    }

    const task = await Task.create({
  projectId,
  title: title.trim(),
  description: description?.trim() || "",
  priority: priority || "Medium",
  assignedTo: assignedTo || null,
  createdBy: req.user.id,

  activity: [
    {
      action: "created",
      user: req.user.id,
    },
  ],
});

    const populatedTask = await Task.findById(task._id)
      .populate("assignedTo", "_id name")
      .populate("createdBy", "_id name");

    res.status(201).json(populatedTask);
  } catch (err) {
    console.error("Error creating task:", err);

    res.status(500).json({
      message: "Error creating task",
    });
  }
};


// =====================================================
// UPDATE TASK
// =====================================================

exports.updateTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    const task = await Task.findById(taskId);

    if (!task) {
      return res.status(404).json({
        message: "Task not found.",
      });
    }

    const { project, hasAccess } =
      await getProjectForUser(
        task.projectId,
        req.user.id
      );

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message: "You do not have access to this project.",
      });
    }

    const {
      title,
      description,
      status,
      priority,
      assignedTo,
    } = req.body;

    // Keep track of the original values
    const oldStatus = task.status;
    const oldAssignedTo = task.assignedTo
      ? task.assignedTo.toString()
      : null;

    let taskWasEdited = false;

    // ============================================
    // TITLE
    // ============================================

    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({
          message: "Task title cannot be empty.",
        });
      }

      if (task.title !== title.trim()) {
        task.title = title.trim();
        taskWasEdited = true;
      }
    }

    // ============================================
    // DESCRIPTION
    // ============================================

    if (description !== undefined) {
      const newDescription = description.trim();

      if (task.description !== newDescription) {
        task.description = newDescription;
        taskWasEdited = true;
      }
    }

    // ============================================
    // STATUS
    // ============================================

    if (status !== undefined) {
      const validStatuses = [
        "todo",
        "in-progress",
        "done",
      ];

      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          message: "Invalid task status.",
        });
      }

      if (task.status !== status) {
        task.status = status;

        task.activity.push({
          action: "status-changed",
          user: req.user.id,
          fromStatus: oldStatus,
          toStatus: status,
        });
      }
    }

    // ============================================
    // PRIORITY
    // ============================================

    if (priority !== undefined) {
      const validPriorities = [
        "Low",
        "Medium",
        "High",
      ];

      if (!validPriorities.includes(priority)) {
        return res.status(400).json({
          message: "Invalid task priority.",
        });
      }

      if (task.priority !== priority) {
        task.priority = priority;
        taskWasEdited = true;
      }
    }

    // ============================================
    // ASSIGNED USER
    // ============================================

    if (assignedTo !== undefined) {
      if (assignedTo === null || assignedTo === "") {
        if (oldAssignedTo !== null) {
          task.assignedTo = null;

          task.activity.push({
            action: "assigned",
            user: req.user.id,
          });
        }
      } else {
        const isOwner =
          project.owner.toString() === assignedTo;

        const isMember = project.members.some(
          (member) =>
            member.toString() === assignedTo
        );

        if (!isOwner && !isMember) {
          return res.status(400).json({
            message:
              "The assigned user is not a member of this project.",
          });
        }

        if (oldAssignedTo !== assignedTo) {
          task.assignedTo = assignedTo;

          task.activity.push({
            action: "assigned",
            user: req.user.id,
          });
        }
      }
    }

    // ============================================
    // GENERAL EDIT
    // ============================================

    if (taskWasEdited) {
      task.activity.push({
        action: "edited",
        user: req.user.id,
      });
    }

    await task.save();

    const updatedTask = await Task.findById(task._id)
      .populate("assignedTo", "_id name")
      .populate("createdBy", "_id name")
      .populate("activity.user", "_id name color")

    res.json(updatedTask);
  } catch (err) {
    console.error("Error updating task:", err);

    res.status(500).json({
      message: "Error updating task",
    });
  }
};

// =====================================================
// DELETE TASK
// =====================================================

exports.deleteTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    const task = await Task.findById(taskId);

    if (!task) {
      return res.status(404).json({
        message: "Task not found.",
      });
    }

    const { project, hasAccess } =
      await getProjectForUser(
        task.projectId,
        req.user.id
      );

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message: "You do not have access to this project.",
      });
    }

    task.deleted = true;
    task.deletedAt = new Date();

    task.activity.push({
      action: "deleted",
      user: req.user.id,
    });

    await task.save();

    res.json({
      message: "Task deleted successfully.",
    });
  } catch (err) {
    console.error("Error deleting task:", err);

    res.status(500).json({
      message: "Error deleting task",
    });
  }
};

// =================================
// PROJECT CHAT
// =================================

exports.getChatMessages = async (req, res) => {
  try {
    const { projectId } = req.params;

    const { project, hasAccess } =
      await getProjectForUser(
        projectId,
        req.user.id
      );

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message:
          "You do not have access to this project.",
      });
    }

    const messages = await ChatMessage.find({
      projectId,
    })
      .populate("sender", "_id name")
      .sort({ createdAt: 1 });

    res.json(messages);
  } catch (err) {
    console.error(
      "Error fetching chat messages:",
      err
    );

    res.status(500).json({
      message: "Error fetching chat messages",
    });
  }
};


exports.sendChatMessage = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { message } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({
        message: "Message cannot be empty.",
      });
    }

    const { project, hasAccess } =
      await getProjectForUser(
        projectId,
        req.user.id
      );

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message:
          "You do not have access to this project.",
      });
    }

    const newMessage =
      await ChatMessage.create({
        projectId,
        sender: req.user.id,
        message: message.trim(),
      });

    const populatedMessage =
      await ChatMessage.findById(
        newMessage._id
      ).populate(
        "sender",
        "_id name"
      );

    res.status(201).json(
      populatedMessage
    );
  } catch (err) {
    console.error(
      "Error sending chat message:",
      err
    );

    res.status(500).json({
      message: "Error sending chat message",
    });
  }
};


exports.editChatMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { message } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({
        message: "Message cannot be empty.",
      });
    }

    const chatMessage =
      await ChatMessage.findById(
        messageId
      );

    if (!chatMessage) {
      return res.status(404).json({
        message: "Message not found.",
      });
    }

    const { project, hasAccess } =
      await getProjectForUser(
        chatMessage.projectId,
        req.user.id
      );

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message:
          "You do not have access to this project.",
      });
    }

    // Only the sender can edit
    if (
      chatMessage.sender.toString() !==
      req.user.id
    ) {
      return res.status(403).json({
        message:
          "You can only edit your own messages.",
      });
    }

    chatMessage.message =
      message.trim();

    chatMessage.edited = true;
    chatMessage.editedAt = new Date();

    await chatMessage.save();

    const updatedMessage =
      await ChatMessage.findById(
        chatMessage._id
      ).populate(
        "sender",
        "_id name"
      );

    res.json(updatedMessage);
  } catch (err) {
    console.error(
      "Error editing chat message:",
      err
    );

    res.status(500).json({
      message: "Error editing chat message",
    });
  }
};


exports.deleteChatMessage = async (
  req,
  res
) => {
  try {
    const { messageId } = req.params;

    const chatMessage =
      await ChatMessage.findById(
        messageId
      );

    if (!chatMessage) {
      return res.status(404).json({
        message: "Message not found.",
      });
    }

    const { project, hasAccess } =
      await getProjectForUser(
        chatMessage.projectId,
        req.user.id
      );

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message:
          "You do not have access to this project.",
      });
    }

    // Only the sender can delete
    if (
      chatMessage.sender.toString() !==
      req.user.id
    ) {
      return res.status(403).json({
        message:
          "You can only delete your own messages.",
      });
    }

    await ChatMessage.findByIdAndDelete(
      messageId
    );

    res.json({
      message:
        "Message deleted successfully.",
    });
  } catch (err) {
    console.error(
      "Error deleting chat message:",
      err
    );

    res.status(500).json({
      message: "Error deleting chat message",
    });
  }
};