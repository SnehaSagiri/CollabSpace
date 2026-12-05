
const mongoose = require("mongoose");

const { generateAIResponse } = require("../services/geminiService");
const Project = require("../models/Project");
const File = require("../models/File");
const { getUserRole } = require("../middleware/projectRoleMiddleware");

// ==========================================
// PROJECT AI RETRIEVAL SETTINGS
// ==========================================

const MAX_RETRIEVED_FILES = 500;
const MAX_SELECTED_FILES = 24;
const MAX_CONTEXT_CHARACTERS = 35000;
const MAX_FILE_CHARACTERS = 12000;
const MAX_INVENTORY_CHARACTERS = 12000;

const STOP_WORDS = new Set([
  "the", "and", "for", "are", "was", "were",
  "with", "from", "this", "that", "what", "when",
  "where", "which", "who", "how", "does", "did",
  "can", "could", "should", "would", "will",
  "has", "have", "had", "its", "into", "about",
  "your", "you", "our", "their", "them", "then",
  "than", "also", "only", "using", "used", "based",
  "explain", "describe", "show", "tell", "please",
  "project", "file", "files", "code", "complete",
  "entire", "whole", "overall", "analyze", "analysis"
]);

// ==========================================
// PROJECT-WIDE QUESTION DETECTION
// ==========================================

const isProjectWideQuestion = (prompt) => {
  return /\b(whole project|entire project|overall architecture|project architecture|codebase|all files|project overview|major components|how .* interact)\b/i.test(
    prompt
  );
};

// ==========================================
// KEYWORD EXTRACTION
// ==========================================

const extractKeywords = (prompt) => {
  return [
    ...new Set(
      prompt.toLowerCase().match(/[a-z0-9_]+/g) || []
    ),
  ].filter(
    (word) =>
      word.length > 2 &&
      !STOP_WORDS.has(word)
  );
};

// ==========================================
// COUNT KEYWORD MATCHES
// ==========================================

const countMatches = (text, keywords) => {
  const lowerText = (text || "").toLowerCase();

  return keywords.reduce((total, keyword) => {
    const matches = lowerText.match(
      new RegExp(
        keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "g"
      )
    );

    return total + (matches ? matches.length : 0);
  }, 0);
};

// ==========================================
// EXTRACT RELEVANT SECTIONS
// ==========================================

const extractRelevantContent = (
  content,
  keywords,
  maxCharacters
) => {
  if (!content || !content.trim()) {
    return "";
  }

  if (content.length <= maxCharacters) {
    return content;
  }

  const lines = content.split("\n");

  const scoredLines = lines.map((line, index) => ({
    index,
    score: countMatches(line, keywords),
  }));

  const relevantLines = scoredLines
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (relevantLines.length === 0) {
    return content.slice(0, maxCharacters);
  }

  const selectedRanges = [];

  for (const item of relevantLines) {
    const start = Math.max(0, item.index - 12);
    const end = Math.min(lines.length - 1, item.index + 12);

    const overlaps = selectedRanges.some(
      (range) =>
        start <= range.end + 2 &&
        end >= range.start - 2
    );

    if (!overlaps) {
      selectedRanges.push({ start, end });
    }
  }

  selectedRanges.sort((a, b) => a.start - b.start);

  const sections = [];
  let totalCharacters = 0;

  for (const range of selectedRanges) {
    const section = lines
      .slice(range.start, range.end + 1)
      .join("\n");

    const remaining = maxCharacters - totalCharacters;

    if (remaining <= 0) break;

    const selectedSection = section.slice(0, remaining);

    sections.push(
      `// Relevant lines ${range.start + 1}-${range.end + 1}\n${selectedSection}`
    );

    totalCharacters += selectedSection.length;
  }

  return sections.join(
    "\n\n// ... additional content omitted ...\n\n"
  );
};

// ==========================================
// ARCHITECTURE FILE PRIORITY
// ==========================================

const getArchitecturePriority = (filePath) => {
  const path = (filePath || "").toLowerCase().replace(/\\/g, "/");
  const name = path.split("/").pop();

  if (
    name === "package.json" ||
    name === "server.js" ||
    name === "app.js" ||
    name === "index.js"
  ) {
    return 30;
  }

  if (path.includes("/routes/") || name.includes("route")) {
    return 25;
  }

  if (path.includes("/models/") || name.includes("model")) {
    return 24;
  }

  if (path.includes("/middleware/")) {
    return 23;
  }

  if (path.includes("/controllers/") || name.includes("controller")) {
    return 22;
  }

  if (path.includes("/services/")) {
    return 20;
  }

  if (
    name === "app.js" ||
    name === "index.js" ||
    name === "main.jsx" ||
    name === "main.js"
  ) {
    return 20;
  }

  if (
    path.includes("/pages/") ||
    path.includes("/components/")
  ) {
    return 15;
  }

  if (
    path.includes("/config/") ||
    path.includes("/utils/") ||
    path.includes("/hooks/")
  ) {
    return 12;
  }

  return 0;
};

// ==========================================
// FULL-STACK FILE RELATIONSHIP DETECTION
// ==========================================

const getRelatedFileKeywords = (prompt) => {
  const text = prompt.toLowerCase();
  const related = new Set();

  const add = (...names) => {
    names.forEach((name) => related.add(name.toLowerCase()));
  };

  if (/upload|multipart|zip|archive|file ingestion/.test(text)) {
    add(
      "FileUploads.jsx",
      "uploadMiddleware.js",
      "projectRoutes.js",
      "projectController.js",
      "File.js"
    );
  }

  if (/explorer|file tree|create file|delete file|file navigation/.test(text)) {
    add(
      "FileExplorer.jsx",
      "projectRoutes.js",
      "projectController.js",
      "File.js"
    );
  }

  if (/editor|monaco|save file|version history|restore version/.test(text)) {
    add(
      "CodeEditor.jsx",
      "projectRoutes.js",
      "projectController.js",
      "File.js",
      "FileVersion.js"
    );
  }

  if (/authentication|authorization|permission|role|jwt/.test(text)) {
    add(
      "authMiddleware.js",
      "projectRoleMiddleware.js",
      "User.js",
      "Project.js"
    );
  }

  return related;
};

// ==========================================
// RANK PROJECT FILES
// ==========================================

const rankProjectFiles = (
  files,
  keywords,
  prompt,
  projectWide
) => {
  const normalizedPrompt = prompt.toLowerCase();

  return files
    .map((file) => {
      const fileName = (file.fileName || "").toLowerCase();
      const filePath = (file.path || "").toLowerCase();
      const language = (file.language || "").toLowerCase();
      const content = (file.content || "").toLowerCase();

      let score = 0;

      // Strongly prioritize explicitly requested files.
if (fileName && normalizedPrompt.includes(fileName)) {
  score += 1000;
}

if (filePath && normalizedPrompt.includes(filePath)) {
  score += 1200;
}

      keywords.forEach((keyword) => {
        if (fileName.includes(keyword)) score += 10;
        if (filePath.includes(keyword)) score += 12;
        if (language.includes(keyword)) score += 3;
      });

      score += Math.min(
        countMatches(content, keywords),
        100
      );

      if (projectWide) {
        score += getArchitecturePriority(filePath);
      }

      return { file, score };
    })
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }

      return (
        new Date(b.file.updatedAt || 0) -
        new Date(a.file.updatedAt || 0)
      );
    });
};

// ==========================================
// EXISTING AI ACTIONS
// ==========================================

exports.askGemini = async (req, res) => {
  try {
    const { prompt, action } = req.body;

    const allowedActions = [
      "explain",
      "generate",
      "debug",
      "refactor",
    ];

    if (!action || !allowedActions.includes(action)) {
      return res.status(400).json({
        message: "Invalid AI action.",
      });
    }

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        message: "A valid prompt is required.",
      });
    }

    if (prompt.length > 12000) {
      return res.status(400).json({
        message: "Prompt must not exceed 12,000 characters.",
      });
    }

    const instructions = {
      explain: "Explain the following code clearly, step by step, for a developer.",
      generate: "Generate clean, working code based on the following request.",
      debug: "Analyze the following code or error, identify the cause, and suggest a corrected solution.",
      refactor: "Refactor the following code for readability, maintainability, and performance without changing its intended behavior.",
    };

    const fullPrompt = `
You are the AI coding assistant inside CollabSpace.

${instructions[action]}

Be accurate. Explain important assumptions.
Do not claim that code has been executed or tested.

User input:
${prompt}
`;

    const result = await generateAIResponse(fullPrompt);

    return res.status(200).json({
      success: true,
      action,
      response: result,
    });

  } catch (error) {
    console.error("Gemini AI Error:", error.message);

    if (error.status === 503 || error.status === 429) {
      return res.status(503).json({
        message: "Gemini is temporarily busy. Please try again in a minute.",
      });
    }

    return res.status(500).json({
      message: "Unable to generate an AI response. Please try again.",
    });
  }
};

// ==========================================
// PROJECT-AWARE AI
// ==========================================


exports.askProjectAI = async (req, res) => {
  try {
    const { projectId, prompt } = req.body;

    if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
      return res.status(400).json({
        message: "A valid project ID is required.",
      });
    }

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        message: "A valid project question is required.",
      });
    }

    if (prompt.length > 5000) {
      return res.status(400).json({
        message: "Your question must not exceed 5,000 characters.",
      });
    }

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    const userId = req.user.id || req.user._id;
    const role = getUserRole(project, userId);

    if (!role) {
      return res.status(403).json({
        message: "You are not a member of this project.",
      });
    }

    const projectWide = isProjectWideQuestion(prompt);

    const projectFiles = await File.find({
      projectId: project._id,
    })
      .select("fileName path language isBinary")
      .sort({ path: 1 })
      .limit(MAX_RETRIEVED_FILES)
      .lean();

    if (!projectFiles.length) {
      return res.status(200).json({
        success: true,
        action: "project",
        filesAnalyzed: 0,
        filesRetrieved: 0,
        filePaths: [],
        response: "This project does not contain any saved files to analyze yet.",
      });
    }

    const fileInventory = projectFiles
      .map((file) =>
        `[${file.isBinary ? "binary" : "text"}] ${file.path}`
      )
      .join("\n")
      .slice(0, MAX_INVENTORY_CHARACTERS);

    const files = await File.find({
      projectId: project._id,
      isBinary: { $ne: true },
      content: { $exists: true, $ne: "" },
    })
      .select("fileName path content language updatedAt")
      .sort({ updatedAt: -1 })
      .limit(MAX_RETRIEVED_FILES)
      .lean();

    if (!files.length) {
      return res.status(200).json({
        success: true,
        action: "project",
        filesAnalyzed: 0,
        filesRetrieved: 0,
        filePaths: [],
        response: "Project files exist, but no saved text content is available for analysis.",
      });
    }

    const keywords = extractKeywords(prompt);

    const rankedFiles = rankProjectFiles(
      files,
      keywords,
      prompt,
      projectWide
    );

    const relatedFileKeywords = getRelatedFileKeywords(prompt);

rankedFiles.forEach((item) => {
  const fileName = (item.file.fileName || "").toLowerCase();

  if (relatedFileKeywords.has(fileName)) {
    item.score += 500;
  }
});

rankedFiles.sort((a, b) => b.score - a.score);

    console.log(
  "PROJECT AI FILE MATCHES:",
  rankedFiles
    .filter((item) =>
      /FileUploads\.jsx|FileExplorer\.jsx|CodeEditor\.jsx/i.test(
        item.file.fileName || item.file.path || ""
      )
    )
    .map((item) => ({
      fileName: item.file.fileName,
      path: item.file.path,
      contentLength: item.file.content?.length || 0,
    }))
);

    // Medium mode: reserve space for architecture and feature files.
    // ==========================================
// PRIORITY-BASED SOURCE FILE RETRIEVAL
// ==========================================

const selectedFiles = [];
const selectedPaths = new Set();

const EXPLICIT_CONTEXT_LIMIT = 60000;
const GENERAL_CONTEXT_LIMIT = 35000;

const normalizedPrompt = prompt.toLowerCase();

const explicitlyRequestedFiles = rankedFiles.filter(({ file }) => {
  const fileName = (file.fileName || "").toLowerCase();
  const filePath = (file.path || "").toLowerCase();

  return (
    (fileName && normalizedPrompt.includes(fileName)) ||
    (filePath && normalizedPrompt.includes(filePath))
  );
});

const addFile = (item, limit, fullSource = false) => {
  if (!item) return;

  const file = item.file;

  if (selectedPaths.has(file.path)) return;

  const currentCharacters = selectedFiles.reduce(
    (sum, entry) => sum + entry.content.length,
    0
  );

  const contextLimit = explicitlyRequestedFiles.length
    ? EXPLICIT_CONTEXT_LIMIT
    : GENERAL_CONTEXT_LIMIT;

  const remaining = contextLimit - currentCharacters;

  if (remaining <= 0) return;

  const allowedCharacters = Math.min(limit, remaining);

  const content = fullSource
    ? (file.content || "").slice(0, allowedCharacters)
    : extractRelevantContent(
        file.content || "",
        keywords,
        allowedCharacters
      );

  if (!content.trim()) return;

  selectedFiles.push({
    path: file.path,
    language: file.language || "plaintext",
    content,
  });

  selectedPaths.add(file.path);
};

// First: retrieve explicitly requested files.
explicitlyRequestedFiles.forEach((item) => {
  addFile(item, EXPLICIT_CONTEXT_LIMIT, true);
});

// Second: retrieve additional relevant files.
if (projectWide) {
  const architectureFiles = rankedFiles.filter((item) =>
    getArchitecturePriority(item.file.path) >= 20
  );

  architectureFiles.forEach((item) => addFile(item, 3500));

  rankedFiles.forEach((item) => addFile(item, 1800));
} else {
  rankedFiles.forEach((item) => {
    if (selectedFiles.length < MAX_SELECTED_FILES) {
      addFile(item, MAX_FILE_CHARACTERS);
    }
  });
}

console.log(
  "PROJECT AI SELECTED FILES:",
  selectedFiles.map((file) => ({
    path: file.path,
    characters: file.content.length,
  }))
);
    if (!selectedFiles.length) {
      return res.status(200).json({
        success: true,
        action: "project",
        filesAnalyzed: 0,
        filesRetrieved: files.length,
        filePaths: [],
        response: "No relevant saved source content was found for this question.",
      });
    }

    console.log("\n========== PROJECT AI SELECTED FILES ==========");

selectedFiles.forEach((file) => {
  console.log({
    path: file.path,
    characters: file.content.length,
  });
});

console.log(
  "TOTAL SELECTED:",
  selectedFiles.length
);

console.log(
  "TOTAL CHARACTERS:",
  selectedFiles.reduce(
    (sum, file) => sum + file.content.length,
    0
  )
);

console.log("================================================\n");

    const projectContext = selectedFiles.map((file) => `
FILE: ${file.path}
LANGUAGE: ${file.language}

${file.content}
`).join("\n--------------------\n");

console.log("========== GEMINI CONTEXT CHECK ==========");
console.log("Selected files:", selectedFiles.length);
console.log(
  "Selected paths:",
  selectedFiles.map((file) => file.path)
);
console.log(
  "Individual file sizes:",
  selectedFiles.map((file) => ({
    path: file.path,
    characters: file.content.length,
  }))
);
console.log("Total context characters:", projectContext.length);
console.log("==========================================");

    let architectureSummary = "";

    // First Gemini request: map the architecture.
    if (projectWide) {
      const architecturePrompt = `
You are analyzing the architecture of ${project.name}.

PROJECT DESCRIPTION:
${project.description || "Not provided."}

AVAILABLE FILE PATHS:
${fileInventory}

SOURCE CONTENT ACTUALLY RETRIEVED:
${projectContext}

Create a concise architecture map covering:
- Backend entry points and server setup
- API routes and controllers
- Database models
- Authentication and authorization middleware
- Frontend entry points, pages and components
- Important connections between these layers

Only describe implementation supported by the supplied source.
Clearly identify anything that cannot be verified.
Do not invent missing details.
`;

      architectureSummary = await generateAIResponse(architecturePrompt);
    }

    // Second Gemini request: answer using the architecture map and source.
    const fullPrompt = `
You are the project-aware AI assistant inside CollabSpace.

PROJECT:
${project.name}

DESCRIPTION:
${project.description || "No description provided."}

USER ROLE:
${role}

ANALYSIS DEPTH:
${projectWide ? "MEDIUM PROJECT-WIDE ANALYSIS" : "MEDIUM QUESTION-SPECIFIC ANALYSIS"}

ARCHITECTURE ANALYSIS:
${architectureSummary || "Not required for this specific question."}

PROJECT FILE INVENTORY:
${fileInventory}

SOURCE FILES ACTUALLY INSPECTED:
${selectedFiles.length}

${projectContext}

USER QUESTION:
${prompt}

INSTRUCTIONS:
- Give a clear, medium-depth technical explanation.
- Explain how relevant frontend, backend, routes, controllers and models interact.
- Use exact paths from the supplied files.
- Base implementation claims on retrieved source content.
- Distinguish inspected files from inventory-only files.
- Mention important files whose contents were not retrieved.
- Do not invent routes, functions, schemas or features.
- Do not claim that you executed or tested the project.
- Keep the answer organized with useful headings.
`;

    const result = await generateAIResponse(fullPrompt);

    return res.status(200).json({
      success: true,
      action: "project",
      analysisMode: projectWide ? "medium-project-wide" : "medium-question-specific",
      filesAnalyzed: selectedFiles.length,
      filesRetrieved: files.length,
      totalProjectFiles: projectFiles.length,
      filePaths: selectedFiles.map((file) => file.path),
      response: result,
    });

  } catch (error) {
    console.error("Project AI Error:", error.message);

    if (error.status === 503 || error.status === 429) {
      return res.status(503).json({
        message: "Gemini is temporarily busy. Please try again in a minute.",
      });
    }

    return res.status(500).json({
      message: "Unable to analyze this project. Please try again.",
    });
  }
};

// --------------------------------------------------
// AI CODE REVIEWER
// --------------------------------------------------

exports.reviewCode = async (req, res) => {
  try {
    const {
      code,
      filePath = "Open file",
      language = "unknown",
      instructions = "",
    } = req.body || {};

    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).json({
        message: "Please provide code to review.",
      });
    }

    if (code.length > 12000) {
      return res.status(400).json({
        message: "Code is too long. Please review a maximum of 12,000 characters at a time.",
      });
    }

    if (
      typeof filePath !== "string" ||
      filePath.length > 500 ||
      typeof language !== "string" ||
      language.length > 100 ||
      typeof instructions !== "string" ||
      instructions.length > 2000
    ) {
      return res.status(400).json({
        message: "Invalid review details.",
      });
    }

    const reviewPrompt =
      "You are a senior software engineer performing a detailed code review for CollabSpace.\\n\\n" +
      "Review the supplied code carefully. Identify only genuine or reasonably suspected issues. " +
      "Do not invent bugs or claim that something is vulnerable without explaining the evidence.\\n\\n" +
      "Review these categories:\\n" +
      "1. Bugs and logical errors\\n" +
      "2. Security vulnerabilities and unsafe input handling\\n" +
      "3. Performance and efficiency problems\\n" +
      "4. Error handling and edge cases\\n" +
      "5. Readability and coding practices\\n\\n" +
      "For every finding, provide:\\n" +
      "- Severity: Critical, High, Medium, or Low\\n" +
      "- Location: line number if it can be determined, otherwise function or code section\\n" +
      "- Issue: what is wrong\\n" +
      "- Explanation: why it matters\\n" +
      "- Suggested fix: a practical correction, preferably with a short code example\\n\\n" +
      "Organize the response into: Summary, Findings, Suggested Fixes, and Positive Observations. " +
      "If no issues are found, say so clearly. Do not rewrite the entire file unless specifically asked.\\n\\n" +
      "File: " + filePath + "\\n" +
      "Language: " + language + "\\n" +
      "Additional review instructions: " + (instructions.trim() || "Perform a comprehensive review.") +
      "\\n\\nCODE TO REVIEW:\\n" +
      code;

    const response = await generateAIResponse(reviewPrompt);

    return res.status(200).json({
      success: true,
      action: "review",
      response,
    });
  } catch (error) {
    console.error("AI code review error:", error);

    return res.status(500).json({
      message: error.message || "Unable to review the code right now.",
    });
  }
};


// --------------------------------------------------
// AI IMPACT ANALYZER
// --------------------------------------------------

exports.analyzeImpact = async (req, res) => {
  try {
    const {
      projectId,
      fileId,
      code,
      instructions = "",
    } = req.body || {};

    if (
      !projectId ||
      !mongoose.Types.ObjectId.isValid(projectId) ||
      !fileId ||
      !mongoose.Types.ObjectId.isValid(fileId)
    ) {
      return res.status(400).json({
        message: "A valid project ID and file ID are required.",
      });
    }

    if (
      typeof code !== "string" ||
      !code.trim() ||
      code.length > 12000
    ) {
      return res.status(400).json({
        message: "File content must be between 1 and 12,000 characters.",
      });
    }

    if (
      typeof instructions !== "string" ||
      instructions.length > 2000
    ) {
      return res.status(400).json({
        message: "Invalid additional instructions.",
      });
    }

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    const userId = req.user.id || req.user._id;
    const role = getUserRole(project, userId);

    if (!role) {
      return res.status(403).json({
        message: "You are not a member of this project.",
      });
    }

    // Confirm that the selected file belongs to this project.
    const targetFile = await File.findOne({
      _id: fileId,
      projectId: project._id,
    })
      .select("fileName path language isBinary")
      .lean();

    if (!targetFile) {
      return res.status(404).json({
        message: "The selected file was not found in this project.",
      });
    }

    if (targetFile.isBinary) {
      return res.status(400).json({
        message: "Impact analysis is available for text files only.",
      });
    }

    // Retrieve the project's saved text files.
    const projectFiles = await File.find({
      projectId: project._id,
      isBinary: { $ne: true },
      content: { $exists: true, $ne: "" },
    })
      .select("fileName path language content updatedAt")
      .sort({ path: 1 })
      .limit(MAX_RETRIEVED_FILES)
      .lean();

    const fileName = targetFile.fileName || "";
    const filePath = targetFile.path || fileName;
    const baseName = fileName.replace(/\.[^.]+$/, "");

    // Extract likely exported functions, classes and variables.
    const symbols = [
      ...new Set(
        [...code.matchAll(
          /\b(?:export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|var)|(?:async\s+)?function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g
        )].map((match) => match[1])
      ),
    ].slice(0, 40);

    const searchTerms = [
      baseName,
      fileName,
      ...symbols,
    ].filter((term) => term && term.length > 2);

    // Build a complete file-path inventory.
    const inventory = projectFiles
      .map((file) => file.path)
      .join("\n")
      .slice(0, MAX_INVENTORY_CHARACTERS);

    // Rank files that may depend on or reference the target file.
    const relatedFiles = projectFiles
      .filter(
        (file) =>
          String(file._id) !== String(fileId)
      )
      .map((file) => {
        const path = (file.path || "").toLowerCase();
        const content = (file.content || "").toLowerCase();

        let score = 0;

        if (
          baseName &&
          content.includes(baseName.toLowerCase())
        ) {
          score += 100;
        }

        if (
          fileName &&
          content.includes(fileName.toLowerCase())
        ) {
          score += 100;
        }

        symbols.forEach((symbol) => {
          score += Math.min(
            countMatches(content, [symbol.toLowerCase()]),
            10
          ) * 3;
        });

        if (
          getArchitecturePriority(path) >= 20
        ) {
          score += 5;
        }

        return { file, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);

    // Keep the selected file and the most relevant related files.
    const selectedFiles = [
      {
        path: filePath,
        language: targetFile.language || "plaintext",
        content: code,
      },
    ];

    let totalCharacters = code.length;

    for (const item of relatedFiles) {
      if (selectedFiles.length >= MAX_SELECTED_FILES) {
        break;
      }

      const remaining = MAX_CONTEXT_CHARACTERS - totalCharacters;

      if (remaining <= 0) break;

      const allowedCharacters = Math.min(
        2500,
        remaining
      );

      const relevantContent = extractRelevantContent(
        item.file.content || "",
        searchTerms,
        allowedCharacters
      );

      if (!relevantContent.trim()) continue;

      selectedFiles.push({
        path: item.file.path,
        language: item.file.language || "plaintext",
        content: relevantContent,
      });

      totalCharacters += relevantContent.length;
    }

    const sourceContext = selectedFiles
      .map((file) => `
FILE: ${file.path}
LANGUAGE: ${file.language}

${file.content}
`)
      .join("\n--------------------\n");

    const impactPrompt = `
You are a senior software engineer and software impact analyst
inside CollabSpace.

PROJECT:
${project.name}

PROJECT DESCRIPTION:
${project.description || "Not provided."}

USER ROLE:
${role}

TARGET FILE:
${filePath}

TARGET FILE LANGUAGE:
${targetFile.language || "unknown"}

TARGET FILE CONTENT:
${code}

PROJECT FILE INVENTORY:
${inventory}

RELATED SOURCE FILES ACTUALLY INSPECTED:
${sourceContext}

ADDITIONAL USER INSTRUCTIONS:
${instructions.trim() || "Perform a comprehensive impact analysis."}

TASK:
Analyze the likely impact of modifying the target file.

Investigate:
1. Which other files, modules, routes, controllers, models,
   components or services may be affected?
2. Which functions, classes, exports, imports or interfaces
   appear connected to the target file?
3. What could break if the target file changes?
4. What risks could arise from changes to its API, data
   structures, function signatures, exports or behavior?
5. Which tests or manual checks should be performed?

RESPONSE FORMAT:

## 1. Impact Summary
Briefly explain the target file's apparent responsibility.

## 2. Potentially Affected Files
For each file, provide:
- Exact file path
- How it appears to be connected
- What could be affected by a change

Distinguish confirmed references from possible relationships.

## 3. Affected Functions and Components
Identify relevant functions, classes, components, APIs or
data structures where supported by the inspected source.

## 4. Risk Assessment
Choose an overall risk level: LOW, MEDIUM or HIGH.

Explain the reasons behind the rating.
Also identify individual high-risk areas if applicable.

## 5. Potential Breaking Changes
List realistic changes that could break other parts
of the project.

## 6. Recommended Tests
Provide practical tests and checks, including relevant
frontend, backend, API and database tests where applicable.

## 7. Files Requiring Manual Inspection
Mention relevant files that appear in the inventory
but whose source contents were not inspected.

IMPORTANT RULES:
- Do not invent dependencies or relationships.
- Use exact file paths from the supplied project data.
- Base confirmed claims only on source code actually inspected.
- Mark uncertain relationships as potential, not confirmed.
- Do not assume that matching names prove a dependency.
- Do not claim that code was executed or tested.
- If insufficient information exists, state that clearly.
- Prioritize useful, actionable technical findings.
`;

    const result = await generateAIResponse(impactPrompt);

    return res.status(200).json({
      success: true,
      action: "impact",
      targetFile: filePath,
      filesAnalyzed: selectedFiles.length,
      totalProjectFiles: projectFiles.length,
      filePaths: selectedFiles.map((file) => file.path),
      response: result,
    });

  } catch (error) {
    console.error("AI Impact Analyzer error:", error);

    if (error.status === 503 || error.status === 429) {
      return res.status(503).json({
        message: "Gemini is temporarily busy. Please try again in a minute.",
      });
    }

    return res.status(500).json({
      message: "Unable to analyze the impact of this file.",
    });
  }
};
