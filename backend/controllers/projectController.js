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

const unzipper = require("unzipper");

const Activity = require("../models/Activity");

const { getUserRole } = require("../middleware/projectRoleMiddleware");


// ----------------- ZIP UPLOAD CONFIGURATION -----------------

const MAX_ZIP_FILES = 500;
const MAX_ZIP_FILE_SIZE = 2 * 1024 * 1024; // 2 MB per source file
const MAX_ZIP_TOTAL_SIZE = 50 * 1024 * 1024; // 50 MB total

const ZIP_CODE_EXTENSIONS = new Set([
  ".js", ".jsx", ".ts", ".tsx",
  ".css", ".html", ".json",
  ".py", ".java", ".c", ".cpp",
  ".h", ".hpp", ".md", ".txt",
  ".csv", ".xml", ".yml", ".yaml",
  ".sql"
]);

const ZIP_EXCLUDED_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "build",
  "dist",
  "coverage",
  ".next",
  ".cache",
  "uploads",
  "__pycache__",
  ".venv",
  "venv"
]);


const getSafeZipFilePath = (entryPath) => {
  if (!entryPath || typeof entryPath !== "string") {
    return null;
  }

  const normalizedPath = entryPath.replace(/\\/g, "/");

  // Reject absolute paths, Windows drive paths, and null bytes.
  if (
    normalizedPath.startsWith("/") ||
    /^[a-zA-Z]:/.test(normalizedPath) ||
    normalizedPath.includes("\0")
  ) {
    return null;
  }

  // Reject directory traversal.
  const segments = normalizedPath.split("/");

  if (
    segments.some(
      (segment) => segment === ".." || segment === "."
    )
  ) {
    return null;
  }

  const cleanSegments = segments.filter(Boolean);

  if (cleanSegments.length === 0) {
    return null;
  }

  // Exclude unnecessary and sensitive directories/files.
  if (
    cleanSegments.some((segment) => {
      const name = segment.toLowerCase();

      return (
        ZIP_EXCLUDED_DIRECTORIES.has(name) ||
        name === ".env" ||
        name.startsWith(".env.")
      );
    })
  ) {
    return null;
  }

  const safePath = cleanSegments.join("/");
  const extension = path.posix.extname(safePath).toLowerCase();

  if (!ZIP_CODE_EXTENSIONS.has(extension)) {
    return null;
  }

  return safePath;
};



// Safely record project-wide activity without failing the main operation.

const recordProjectActivity = async ({

  project,

  user,

  action,

  description,

  targetId = null,

  targetType = null,

}) => {

  try {

    await Activity.create({ project, user, action, description, targetId, targetType });

    console.log("ACTIVITY SAVED:", action);

  } catch (error) {

    console.error(`Failed to record project activity (${action}):`, error);

  }

};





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



    await recordProjectActivity({

      project: newProject._id,

      user: req.user.id,

      action: "project-created",

      description: `Created the project "${newProject.name}"`,

      targetId: newProject._id,

      targetType: "Project",

    });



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



  // NEW: Current user's role in this project

  currentUserRole: getUserRole(p, req.user.id),



  // NEW: Roles assigned to project members

  memberRoles: (p.memberRoles || []).map((entry) => ({

  user: entry.user?._id

    ? entry.user._id.toString()

    : entry.user.toString(),

  role: entry.role,

})),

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





exports.searchUsersByUsername = async (req, res) => {

  try {

    const { projectId } = req.params;



    const username = (req.query.username || "")

      .trim()

      .toLowerCase();



    if (!/^[a-z0-9_]{3,20}$/.test(username)) {

      return res.status(400).json({

        message: "Enter a valid username (3-20 characters)"

      });

    }



    const project = await Project.findById(projectId)

      .select("owner members");



    if (!project) {

      return res.status(404).json({

        message: "Project not found"

      });

    }



    const currentRole = getUserRole(project, req.user.id);



    if (!["Owner", "Admin"].includes(currentRole)) {

      return res.status(403).json({

        message: "You cannot search for project members"

      });

    }



    const existingMemberIds = [

      ...project.members,

      project.owner

    ].map(id => String(id));



    const users = await User.find({

      username: {

        $regex: `^${username}`

      },

      _id: {

        $nin: existingMemberIds

      }

    })

      .select("_id name username profilePicture")

      .limit(10)

      .lean();



    res.json(users);



  } catch (error) {

    console.error("Username search error:", error);



    res.status(500).json({

      message: "Error searching for users"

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

        message: "Member ID is required",

      });

    }



    const project = await Project.findById(projectId);



    if (!project) {

      return res.status(404).json({

        message: "Project not found",

      });

    }



    const currentRole = getUserRole(project, req.user.id);



    if (!["Owner", "Admin"].includes(currentRole)) {

      return res.status(403).json({

        message: "You cannot add project members",

      });

    }



    if (project.owner.toString() === memberId) {

      return res.status(400).json({

        message: "This user is already the project owner",

      });

    }



    const addedUser = await User.findById(memberId).select("name username");



    if (!addedUser) {

      return res.status(404).json({

        message: "User not found",

      });

    }



    const alreadyMember = project.members.some(

      (member) => member.toString() === memberId

    );



    if (alreadyMember) {

      return res.status(400).json({

        message: "User is already a project member",

      });

    }



    project.members.push(memberId);



    // Admins can add only Editors; Owners can add Editors by default.

    project.memberRoles = project.memberRoles || [];

    project.memberRoles.push({

      user: memberId,

      role: "Editor",

    });



    await project.save();



    await recordProjectActivity({

      project: project._id,

      user: req.user.id,

      action: "member-added",

      description: `Added ${addedUser.name || "a member"} (@${addedUser.username || "unknown"}) to the project as Editor`,

      targetId: memberId,

      targetType: "User",

    });



    res.json({

      message: "Member added successfully",

    });

  } catch (error) {

    console.error("Error adding member:", error);

    res.status(500).json({

      message: "Error adding member",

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

        message: "Project not found",

      });

    }



    const currentRole = getUserRole(project, req.user.id);



    if (!["Owner", "Admin"].includes(currentRole)) {

      return res.status(403).json({

        message: "You cannot remove project members",

      });

    }



    if (project.owner.toString() === memberId) {

      return res.status(400).json({

        message: "Project owner cannot be removed",

      });

    }



    const isMember = project.members.some(

      (member) => member.toString() === memberId

    );



    if (!isMember) {

      return res.status(404).json({

        message: "User is not a member of this project",

      });

    }



    const targetRole = getUserRole(project, memberId);



    if (

      currentRole === "Admin" &&

      targetRole === "Admin"

    ) {

      return res.status(403).json({

        message: "Admins cannot remove other Admins",

      });

    }



    const removedUser = await User.findById(memberId).select("name username");



    project.members = project.members.filter(

      (member) => member.toString() !== memberId

    );



    project.memberRoles = (project.memberRoles || []).filter(

  (entry) =>

    (entry.user?._id

      ? entry.user._id.toString()

      : entry.user.toString()) !== memberId

);



    await project.save();



    await recordProjectActivity({

      project: project._id,

      user: req.user.id,

      action: "member-removed",

      description: `Removed ${removedUser?.name || "a member"} (@${removedUser?.username || "unknown"}) from the project`,

      targetId: memberId,

      targetType: "User",

    });



    res.json({

      message: "Member removed successfully",

    });

  } catch (error) {

    console.error("Error removing member:", error);

    res.status(500).json({

      message: "Error removing member",

    });

  }

};



// =====================================================

// PROJECT ROLES & PERMISSIONS

// =====================================================



exports.getProjectRoles = async (req, res) => {

  try {

    const { projectId } = req.params;



    const project = await Project.findById(projectId)

      .populate("owner", "_id name email")

      .populate("members", "_id name email");



    if (!project) {

      return res.status(404).json({

        message: "Project not found",

      });

    }



    const currentUserRole = getUserRole(project, req.user.id);



    if (!currentUserRole) {

      return res.status(403).json({

        message: "You do not have access to this project",

      });

    }



    const owner = {

      _id: project.owner._id,

      name: project.owner.name || "Unknown",

      email: project.owner.email || "",

      role: "Owner",

      isOwner: true,

    };



    const members = project.members

      .filter((member) => member._id.toString() !== project.owner._id.toString())

      .map((member) => {

        const roleEntry = (project.memberRoles || []).find(

  (entry) =>

    (entry.user?._id

      ? entry.user._id.toString()

      : entry.user.toString()) === member._id.toString()

);



        return {

          _id: member._id,

          name: member.name || "Unknown",

          email: member.email || "",

          role: roleEntry?.role || "Editor",

          isOwner: false,

        };

      });



    res.json({

      members: [owner, ...members],

      currentUserRole,

      canManageRoles: ["Owner", "Admin"].includes(currentUserRole),

    });

  } catch (error) {

    console.error("Error fetching project roles:", error);

    res.status(500).json({

      message: "Error fetching project roles",

    });

  }

};





exports.updateMemberRole = async (req, res) => {

  try {

    const { projectId, memberId } = req.params;

    const { role } = req.body;



    const validRoles = ["Admin", "Editor", "Viewer"];



    if (!validRoles.includes(role)) {

      return res.status(400).json({

        message: "Invalid role",

      });

    }



    const project = await Project.findById(projectId);



    if (!project) {

      return res.status(404).json({

        message: "Project not found",

      });

    }



    const currentUserRole = getUserRole(project, req.user.id);



    if (!["Owner", "Admin"].includes(currentUserRole)) {

      return res.status(403).json({

        message: "You cannot manage project roles",

      });

    }



    if (project.owner.toString() === memberId) {

      return res.status(400).json({

        message: "The project owner cannot be reassigned",

      });

    }



    const isMember = project.members.some(

      (member) => member.toString() === memberId

    );



    if (!isMember) {

      return res.status(404).json({

        message: "Project member not found",

      });

    }



    const existingEntry = (project.memberRoles || []).find(

      (entry) => String(entry.user?._id || entry.user) === memberId

    );



    const targetRole = existingEntry?.role || "Editor";



    // Admins can only manage Editors and Viewers.

    if (

      currentUserRole === "Admin" &&

      (targetRole === "Admin" || role === "Admin")

    ) {

      return res.status(403).json({

        message: "Only the project owner can assign or manage Admins",

      });

    }



    // Avoid recording a role-change event when the role is unchanged.

    if (targetRole === role) {

      return res.json({

        message: "Member already has this role",

        memberId,

        role,

      });

    }



    if (existingEntry) {

      existingEntry.role = role;

    } else {

      project.memberRoles = project.memberRoles || [];

      project.memberRoles.push({

        user: memberId,

        role,

      });

    }



    await project.save();



    const targetUser = await User.findById(memberId).select("name username");



    await recordProjectActivity({

      project: project._id,

      user: req.user.id,

      action: "member-role-updated",

      description: `Changed ${targetUser?.name || "a member"} (@${targetUser?.username || "unknown"})'s role from ${targetRole} to ${role}`,

      targetId: memberId,

      targetType: "User",

    });



    res.json({

      message: "Member role updated successfully",

      memberId,

      previousRole: targetRole,

      role,

    });

  } catch (error) {

    console.error("Error updating member role:", error);

    res.status(500).json({

      message: "Error updating member role",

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



    const alreadyMember =

      project.members.some(

        (member) => member.toString() === userId

      ) ||

      project.owner.toString() === userId;



    if (alreadyMember) {

      return res.status(400).json({

        message: "You are already part of this project"

      });

    }



    project.members.push(userId);



    project.memberRoles = project.memberRoles || [];

    project.memberRoles.push({

      user: userId,

      role: "Editor",

    });



    await project.save();



    const joinedUser = await User.findById(userId).select("name username");

    await recordProjectActivity({

      project: project._id,

      user: userId,

      action: "member-joined",

      description: `${joinedUser?.name || "A new member"} (@${joinedUser?.username || "unknown"}) joined the project as Editor`,

      targetId: userId,

      targetType: "User",

    });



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

        message: "Project not found",

      });

    }



    if (project.owner.toString() !== req.user.id) {

      return res.status(403).json({

        message: "Only owner can regenerate code",

      });

    }



    project.inviteCode = crypto.randomBytes(4).toString("hex");



    await project.save();



    // Record activity

    await recordProjectActivity({

      project: project._id,

      user: req.user.id,

      action: "invite-code-regenerated",

      description: "regenerated the project invite code",

      targetType: "Project",

      targetId: project._id,

    });



    res.json({

      inviteCode: project.inviteCode,

    });

  } catch (err) {

    console.error(err);



    res.status(500).json({

      message: "Server error",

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



    await recordProjectActivity({

      project: projectId,

      user: req.user.id,

      action: "file-created",

      description: `Created the file "${newFile.fileName}"`,

      targetId: newFile._id,

      targetType: "File",

    });



    res.status(201).json(newFile);



  } catch (err) {

    console.error("Error creating file:", err);



    res.status(500).json({

      message: "Error creating file"

    });

  }

};





// ----------------- GET FILES -----------------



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
        message: "Project not found",
      });
    }

    if (!access.hasAccess) {
      return res.status(403).json({
        message: "You are not a member of this project",
      });
    }

    const files = await File.find({
      projectId,
    })
      .populate("createdBy", "_id name username")
      .sort({ path: 1 });

    res.json(files);

  } catch (err) {
    console.error("Error fetching files:", err);

    res.status(500).json({
      message: "Error fetching files",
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



    const contentChanged =

      content !== undefined && content !== file.content;

    const metadataChanged =

      (fileName !== undefined && fileName !== file.fileName) ||

      (path !== undefined && path !== file.path) ||

      (language !== undefined && language !== file.language);



    /*

      Only create a version when the code actually changes.

    */

    if (contentChanged) {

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



    if (contentChanged || metadataChanged) {

      await recordProjectActivity({

        project: file.projectId,

        user: req.user.id,

        action: "file-updated",

        description: `Updated the file "${file.fileName}"`,

        targetId: file._id,

        targetType: "File",

      });

    }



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



    await recordProjectActivity({

      project: file.projectId,

      user: req.user.id,

      action: "file-restored",

      description: `Restored an earlier version of "${file.fileName}"`,

      targetId: file._id,

      targetType: "File",

    });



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

if (file.isBinary && file.storagePath) {
      const safeStoragePath = getSafeProjectStoragePath(
        file.projectId,
        file.storagePath
      );

      if (safeStoragePath && fs.existsSync(safeStoragePath)) {
        safeUnlink(safeStoragePath);
      } else {
        console.warn("Skipped unsafe or missing binary storage path.");
      }
    }



await File.findByIdAndDelete(fileId);



await recordProjectActivity({

  project: file.projectId,

  user: req.user.id,

  action: "file-deleted",

  description: `Deleted the file "${file.fileName}"`,

  targetId: file._id,

  targetType: "File",

});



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

    if (file.isBinary) {
      const safeStoragePath = getSafeProjectStoragePath(
        file.projectId,
        file.storagePath
      );

      if (!safeStoragePath || !fs.existsSync(safeStoragePath)) {
        return res.status(404).json({
          message: "Binary file is missing or has an invalid storage path.",
        });
      }

      return res.download(safeStoragePath, file.fileName);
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

    if (file.isBinary) {
      const safeStoragePath = getSafeProjectStoragePath(
        file.projectId,
        file.storagePath
      );

      if (!safeStoragePath || !fs.existsSync(safeStoragePath)) {
        return res.status(404).json({
          message: "Binary file is missing or has an invalid storage path.",
        });
      }

      const extension = path.extname(file.fileName || "").toLowerCase();

      res.setHeader("X-Content-Type-Options", "nosniff");

      res.setHeader(
        "Content-Type",
        extension === ".svg"
          ? "application/octet-stream"
          : file.mimeType || "application/octet-stream"
      );

      if (extension === ".svg") {
        res.setHeader("Content-Disposition", "attachment");
      }

      return res.sendFile(safeStoragePath);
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





// Safely resolve project-relative paths and binary storage paths.
const getSafeProjectRelativePath = (input) => {
  if (!input || typeof input !== "string" || input.includes("\0")) {
    return null;
  }

  const normalized = input.replace(/\\/g, "/");

  if (
    normalized.startsWith("/") ||
    /^[a-zA-Z]:/.test(normalized) ||
    normalized.startsWith("//")
  ) {
    return null;
  }

  const segments = normalized.split("/");

  if (
    segments.some(
      (segment) => segment === "." || segment === ".." || !segment
    )
  ) {
    return null;
  }

  const safePath = path.posix.normalize(normalized);

  if (
    !safePath ||
    safePath === "." ||
    safePath.startsWith("../") ||
    path.posix.isAbsolute(safePath)
  ) {
    return null;
  }

  return safePath;
};

const getSafeProjectStoragePath = (projectId, storagePath) => {
  if (!projectId || !storagePath || typeof storagePath !== "string") {
    return null;
  }

  const projectRoot = path.resolve(
    __dirname,
    "..",
    "uploads",
    "projects",
    String(projectId)
  );

  const resolvedStoragePath = path.resolve(storagePath);
  const relativePath = path.relative(projectRoot, resolvedStoragePath);

  if (
    !relativePath ||
    relativePath === "." ||
    relativePath.startsWith(".." + path.sep) ||
    relativePath === ".." ||
    path.isAbsolute(relativePath)
  ) {
    return null;
  }

  return resolvedStoragePath;
};

const safeUnlink = (filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error("Temporary file cleanup failed:", error.message);
  }
};

exports.uploadFiles = async (req, res) => {
  const uploadedFiles = [];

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

  const saveTextFile = async ({
    projectId,
    filePath,
    content,
    size,
    mimeType,
    userId,
  }) => {
    const existingFile = await File.findOne({
      projectId,
      path: filePath,
    });

    if (existingFile) {
      return null;
    }

    const extension = path.posix.extname(filePath).toLowerCase();

    const newFile = new File({
      projectId,
      fileName: path.posix.basename(filePath),
      path: filePath,
      content,
      language: languageMap[extension] || "plaintext",
      mimeType: mimeType || "text/plain",
      size,
      isBinary: false,
      storagePath: null,
      createdBy: userId,
    });

    await newFile.save();

    await recordProjectActivity({
      project: projectId,
      user: userId,
      action: "file-uploaded",
      description: `Uploaded the file "${filePath}"`,
      targetId: newFile._id,
      targetType: "File",
    });

    return File.findById(newFile._id).populate(
      "createdBy",
      "_id name username"
    );
  };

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

    let skippedFiles = 0;

    for (const uploadedFile of req.files) {
      const isZip =
        path.extname(uploadedFile.originalname).toLowerCase() === ".zip";

      // ZIP FILE PROCESSING
      if (isZip) {
        const directory = await unzipper.Open.file(
          uploadedFile.path
        );

        const entries = directory.files.filter(
          (entry) => entry.type === "File"
        );

        if (entries.length > MAX_ZIP_FILES) {
          return res.status(400).json({
            message: `ZIP contains too many files. Maximum allowed: ${MAX_ZIP_FILES}`,
          });
        }

        let totalExtractedSize = 0;

        for (const entry of entries) {
          const filePath = getSafeZipFilePath(entry.path);

          if (!filePath) {
            skippedFiles++;
            continue;
          }

          const declaredSize = entry.uncompressedSize || 0;

          if (declaredSize > MAX_ZIP_FILE_SIZE) {
            skippedFiles++;
            continue;
          }

          if (
            totalExtractedSize + declaredSize >
            MAX_ZIP_TOTAL_SIZE
          ) {
            skippedFiles++;
            continue;
          }

          const existingFile = await File.findOne({
            projectId,
            path: filePath,
          });

          if (existingFile) {
            skippedFiles++;
            continue;
          }

          const chunks = [];
          let actualSize = 0;

          for await (const chunk of entry.stream()) {
            actualSize += chunk.length;

            if (actualSize > MAX_ZIP_FILE_SIZE) {
              throw new Error(
                `ZIP entry exceeds size limit: ${filePath}`
              );
            }

            chunks.push(chunk);
          }

          if (
            totalExtractedSize + actualSize >
            MAX_ZIP_TOTAL_SIZE
          ) {
            skippedFiles++;
            continue;
          }

          const buffer = Buffer.concat(chunks);
          const content = buffer.toString("utf8");

          const savedFile = await saveTextFile({
            projectId,
            filePath,
            content,
            size: buffer.length,
            mimeType: "text/plain",
            userId: req.user.id,
          });

          if (savedFile) {
            uploadedFiles.push(savedFile);
            totalExtractedSize += buffer.length;
          } else {
            skippedFiles++;
          }
        }

        continue;
      }

      // INDIVIDUAL FILE UPLOAD

      const safeFileName = path.basename(
        uploadedFile.originalname
      );

      const filePath = safeFileName;

      const existingFile = await File.findOne({
        projectId,
        path: filePath,
      });

      if (existingFile) {
        if (fs.existsSync(uploadedFile.path)) {
          fs.unlinkSync(uploadedFile.path);
        }

        skippedFiles++;
        continue;
      }

      const extension = path.extname(safeFileName).toLowerCase();

      const isCodeFile = ZIP_CODE_EXTENSIONS.has(extension);
      const language = languageMap[extension] || "plaintext";

      let content = "";

      if (isCodeFile) {
        content = fs.readFileSync(
          uploadedFile.path,
          "utf8"
        );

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

      await recordProjectActivity({
        project: projectId,
        user: req.user.id,
        action: "file-uploaded",
        description: `Uploaded the file "${newFile.fileName}"`,
        targetId: newFile._id,
        targetType: "File",
      });

      const populatedFile = await File.findById(
  newFile._id
).populate("createdBy", "_id name username");

      uploadedFiles.push(populatedFile);
    }

    return res.status(201).json({
      message: "Files uploaded successfully",
      files: uploadedFiles,
      uploadedCount: uploadedFiles.length,
      skippedCount: skippedFiles,
    });

  } catch (err) {
    console.error("Error uploading files:", err);

    return res.status(500).json({
      message: err.message || "Error uploading files",
    });

  } finally {
    // Remove temporary ZIP files after processing.
    for (const file of req.files || []) {
      if (
        path.extname(file.originalname).toLowerCase() === ".zip" &&
        fs.existsSync(file.path)
      ) {
        fs.unlinkSync(file.path);
      }
    }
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



    await recordProjectActivity({

      project: project._id,

      user: req.user.id,

      action: "project-completed",

      description: `Marked the project "${project.name}" as completed`,

      targetId: project._id,

      targetType: "Project",

    });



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



// Clean up temporary upload files after the original upload handler.
// Successfully saved binary files remain on disk.
const originalUploadFiles = exports.uploadFiles;

exports.uploadFiles = async (req, res) => {
  try {
    return await originalUploadFiles(req, res);
  } finally {
    for (const uploadedFile of req.files || []) {
      try {
        const storedFile = await File.findOne({
          isBinary: true,
          storagePath: path.resolve(uploadedFile.path),
        }).select("_id");

        if (!storedFile) {
          safeUnlink(uploadedFile.path);
        }
      } catch (cleanupError) {
        console.error(
          "Upload cleanup verification failed:",
          cleanupError.message
        );
      }
    }
  }
};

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



    // Add only safe project-relative paths and verified binary files.
    for (const file of files) {
      const safePath = getSafeProjectRelativePath(
        file.path || file.fileName
      );

      if (!safePath) {
        console.warn("Skipped unsafe project archive path:", file._id);
        continue;
      }

      if (file.isBinary) {
        const safeStoragePath = getSafeProjectStoragePath(
          file.projectId,
          file.storagePath
        );

        if (!safeStoragePath || !fs.existsSync(safeStoragePath)) {
          console.warn("Skipped missing or unsafe binary file:", file._id);
          continue;
        }

        archive.file(safeStoragePath, {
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



    await recordProjectActivity({

      project: project._id,

      user: req.user.id,

      action: "project-reopened",

      description: `Reopened the project "${project.name}"`,

      targetId: project._id,

      targetType: "Project",

    });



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





await recordProjectActivity({

  project: projectId,

  user: req.user.id,

  action: "task-created",

  description: `Created the task "${task.title}"`,

  targetId: task._id,

  targetType: "Task",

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

    const oldTitle = task.title;

    const oldDescription = task.description || "";

    const oldPriority = task.priority;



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



    if (oldStatus !== task.status) {

      const statusLabels = {

        todo: "To Do",

        "in-progress": "In Progress",

        done: "Completed",

      };



      await recordProjectActivity({

        project: task.projectId,

        user: req.user.id,

        action: "task-status-changed",

        description: `Changed "${task.title}" from ${statusLabels[oldStatus] || oldStatus} to ${statusLabels[task.status] || task.status}`,

        targetId: task._id,

        targetType: "Task",

      });

    }



    const newAssignedTo = task.assignedTo

      ? task.assignedTo.toString()

      : null;



    if (oldAssignedTo !== newAssignedTo) {

      if (newAssignedTo) {

        const assignedUser = await User.findById(newAssignedTo).select("name");



        await recordProjectActivity({

          project: task.projectId,

          user: req.user.id,

          action: "task-assigned",

          description: `Assigned "${task.title}" to ${assignedUser?.name || "a project member"}`,

          targetId: task._id,

          targetType: "Task",

        });

      } else {

        await recordProjectActivity({

          project: task.projectId,

          user: req.user.id,

          action: "task-unassigned",

          description: `Removed the assignee from "${task.title}"`,

          targetId: task._id,

          targetType: "Task",

        });

      }

    }



    const updatedFields = [];



if (oldTitle !== task.title) {

  updatedFields.push("title");

}



if (oldDescription !== (task.description || "")) {

  updatedFields.push("description");

}



if (oldPriority !== task.priority) {

  updatedFields.push("priority");

}



if (updatedFields.length > 0) {

  await recordProjectActivity({

    project: task.projectId,

    user: req.user.id,

    action: "task-updated",

    description: `Updated ${updatedFields.join(", ")} of the task "${task.title}"`,

    targetId: task._id,

    targetType: "Task",

  });

}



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



    await recordProjectActivity({

      project: task.projectId,

      user: req.user.id,

      action: "task-deleted",

      description: `Deleted the task "${task.title}"`,

      targetId: task._id,

      targetType: "Task",

    });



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

      .populate("sender", "_id name username avatar profilePicture")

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



    await recordProjectActivity({

      project: projectId,

      user: req.user.id,

      action: "chat-message-sent",

      description: "Sent a message in project chat",

      targetId: newMessage._id,

      targetType: "ChatMessage",

    });



    const populatedMessage =

      await ChatMessage.findById(

        newMessage._id

      ).populate(

  "sender",

  "_id name username avatar profilePicture"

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



    await recordProjectActivity({

      project: chatMessage.projectId,

      user: req.user.id,

      action: "chat-message-edited",

      description: "Edited a message in project chat",

      targetId: chatMessage._id,

      targetType: "ChatMessage",

    });



    const updatedMessage =

      await ChatMessage.findById(

        chatMessage._id

      ).populate(

  "sender",

  "_id name username avatar profilePicture"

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



    await recordProjectActivity({

      project: chatMessage.projectId,

      user: req.user.id,

      action: "chat-message-deleted",

      description: "Deleted a message from project chat",

      targetId: chatMessage._id,

      targetType: "ChatMessage",

    });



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







exports.getProjectActivities = async (req, res) => {

  try {

    const { projectId } = req.params;



    // Check project access

    const { project, hasAccess } = await getProjectForUser(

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

        message: "You do not have access to this project.",

      });

    }



    // Pagination

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const limit = Math.min(

      50,

      Math.max(1, parseInt(req.query.limit, 10) || 20)

    );

    const skip = (page - 1) * limit;



    // Activity categories

    const categoryActions = {

      projects: [

        "project-created",

        "project-completed",

        "project-reopened",

        "invite-code-regenerated",

      ],

      tasks: [

        "task-created",

        "task-updated",

        "task-status-changed",

        "task-assigned",

        "task-unassigned",

        "task-deleted",

      ],

      members: [

        "member-added",

        "member-joined",

        "member-removed",

        "member-role-updated",

      ],

      files: [

        "file-created",

        "file-uploaded",

        "file-updated",

        "file-restored",

        "file-deleted",

      ],

      chat: [

        "chat-message-sent",

        "chat-message-edited",

        "chat-message-deleted",

      ],

    };



    const category = req.query.category || "all";



    if (

      category !== "all" &&

      !Object.prototype.hasOwnProperty.call(categoryActions, category)

    ) {

      return res.status(400).json({

        message: "Invalid activity category.",

      });

    }



    // Build database query

    const query = {

      project: projectId,

    };



    if (category !== "all") {

      query.action = {

        $in: categoryActions[category],

      };

    }



    // Fetch activities and total count together

    const [activities, totalActivities] = await Promise.all([

      Activity.find(query)

        .populate("user", "name username")

        .sort({ createdAt: -1 })

        .skip(skip)

        .limit(limit),



      Activity.countDocuments(query),

    ]);



    const totalPages = Math.ceil(totalActivities / limit);



    res.json({

      activities,

      pagination: {

        currentPage: page,

        limit,

        totalActivities,

        totalPages,

        hasNextPage: page < totalPages,

        hasPreviousPage: page > 1,

      },

    });

  } catch (err) {

    console.error("Error fetching project activities:", err);



    res.status(500).json({

      message: "Error fetching project activities",

    });

  }

};