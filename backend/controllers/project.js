const Project = require("../models/Project");
const File = require("../models/File");

// CREATE PROJECT
exports.createProject = async (req, res) => {
    try {
        const { name, description, userId } = req.body;
        const project = new Project({ name, description, members: [userId], owner: userId });
        await project.save();
        res.status(201).json(project);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error creating project" });
    }
};

// GET USER PROJECTS
exports.getUserProjects = async (req, res) => {
    try {
        const userId = req.user.id; // from authMiddleware

        const projects = await Project.find({
    $or: [
        { owner: userId },
        { members: userId }
    ]
})
.populate("owner", "name email")
.populate("members", "name email");

        res.json(projects);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error fetching projects" });
    }
};

// ADD MEMBER
exports.addMember = async (req, res) => {
    try {
        const { userId } = req.body;
        await Project.findByIdAndUpdate(req.params.projectId, { $addToSet: { members: userId } });
        res.json({ message: "Member added" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error adding member" });
    }
};

// ADD FILE
exports.addFile = async (req, res) => {
    try {
        const { fileName, content } = req.body;
        const file = new File({ projectId: req.params.projectId, fileName, content: content || "" });
        await file.save();
        res.status(201).json(file);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error adding file" });
    }
};

// GET FILES
exports.getFiles = async (req, res) => {
    try {
        const files = await File.find({ projectId: req.params.projectId });
        res.json(files);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error fetching files" });
    }
};

// UPDATE FILE
exports.updateFile = async (req, res) => {
    try {
        const { content } = req.body;
        const updatedFile = await File.findByIdAndUpdate(req.params.fileId, { content, updatedAt: Date.now() }, { new: true });
        if (!updatedFile) return res.status(404).json({ message: "File not found" });
        res.json(updatedFile);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error updating file" });
    }
};
