import { API_BASE_URL } from "../config/api";

import React, { useCallback, useEffect, useRef, useState } from "react";
import "./CodeEditor.css";
import Editor from "@monaco-editor/react";

const API_URL = `${API_BASE_URL}/api/projects`;
const AI_API_URL = `${API_BASE_URL}/api/ai/ask`;
const PROJECT_AI_API_URL = `${API_BASE_URL}/api/ai/project`;
const REVIEW_AI_API_URL = `${API_BASE_URL}/api/ai/review`;
const IMPACT_AI_URL = `${API_BASE_URL}/api/ai/impact`;

const MEMBER_COLORS = [
  { name: "Purple", className: "member-purple" },
  { name: "Blue", className: "member-blue" },
  { name: "Green", className: "member-green" },
  { name: "Orange", className: "member-orange" },
  { name: "Red", className: "member-red" },
  { name: "Pink", className: "member-pink" },
  { name: "Cyan", className: "member-cyan" },
  { name: "Yellow", className: "member-yellow" },
  { name: "Indigo", className: "member-indigo" },
  { name: "Teal", className: "member-teal" },
  { name: "Coral", className: "member-coral" },
  { name: "Violet", className: "member-violet" },
];

const AI_ACTIONS = [
  { id: "explain", label: "Explain", icon: "📖" },
  { id: "debug", label: "Debug", icon: "🐞" },
  { id: "generate", label: "Generate", icon: "✨" },
  { id: "refactor", label: "Refactor", icon: "🔧" },
  { id: "project", label: "Ask Project", icon: "🧠" },
  { id: "review", label: "Code Review", icon: "[CR]" },
  { id: "impact", label: "Impact Analyzer", icon: "🔍" },
];

const AI_ACTION_DESCRIPTIONS = {
  explain: {
    title: "Explain Code",
    description:
      "Understand what your code does, how it works, and how its different parts are connected.",
  },
  debug: {
    title: "Debug Code",
    description:
      "Find bugs, identify errors, understand their causes, and get suggestions to fix them.",
  },
  generate: {
    title: "Generate Code",
    description:
      "Generate new code based on your requirements, with the option to provide existing code as context.",
  },
  refactor: {
    title: "Refactor Code",
    description:
      "Improve code readability, structure, and maintainability without changing its intended behavior.",
  },
  project: {
    title: "Ask Project",
    description:
      "Ask questions about your entire project, including its files, functionality, dependencies, and implementation.",
  },
  review: {
    title: "Code Review",
    description:
      "Review your code for potential bugs, security issues, code quality problems, and best practices.",
  },
  impact: {
    title: "Impact Analyzer",
    description:
      "Discover which files, functions, and components could be affected by changes. Get risk assessments and testing recommendations.",
  },
};


// Kept outside the component so it does not create
// React hook dependency warnings.
const getRulerColor = (colorName) => {
  const colors = {
    Purple: "#a855f7",
    Blue: "#3b82f6",
    Green: "#22c55e",
    Orange: "#f97316",
    Red: "#ef4444",
    Pink: "#ec4899",
    Cyan: "#06b6d4",
    Yellow: "#eab308",
    Indigo: "#6366f1",
    Teal: "#14b8a6",
    Coral: "#fb7185",
    Violet: "#8b5cf6",
  };

  return colors[colorName] || "#a855f7";
};

const CodeEditor = ({ file, token, projectId, onFileSaved }) => {
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const [selectedVersion, setSelectedVersion] = useState(null);
  const [loadingVersion, setLoadingVersion] = useState(false);

  const [memberColors, setMemberColors] = useState({});

  // AI assistant state
  const [showAI, setShowAI] = useState(false);
  const [aiAction, setAiAction] = useState("explain");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [copied, setCopied] = useState(false);

  const pendingChanges = useRef([]);

  // Monaco editor used for the normal editor
  const editorRef = useRef(null);

  // Monaco editor used for the version preview
  const versionEditorRef = useRef(null);

  // Stores current decorations so they can be removed/replaced
  const versionDecorationsRef = useRef([]);

  /*
    Load the selected file into the normal editor.
  */
  useEffect(() => {
    if (file) {
      setContent(file.content || "");
      setMessage("");
      pendingChanges.current = [];
      setSelectedVersion(null);

      setAiResponse("");
      setAiError("");
      setAiPrompt("");
    }
  }, [file]);

  /*
    Assign stable colors to members.
  */
  useEffect(() => {
    if (!history || history.length === 0) {
      return;
    }

    const sortedHistory = [...history].sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
    );

    const newColorMap = {};
    let colorIndex = 0;

    sortedHistory.forEach((version) => {
      const user = version.editedBy;

      if (!user) return;

      const userId =
        user._id ||
        user.id ||
        user.email ||
        user.name;

      if (!userId) return;

      if (!newColorMap[userId]) {
        newColorMap[userId] =
          MEMBER_COLORS[colorIndex % MEMBER_COLORS.length];

        colorIndex++;
      }
    });

    setMemberColors(newColorMap);
  }, [history]);

  /*
    Get a unique identifier for a member.
  */
  const getUserId = (user) => {
    if (!user) return null;

    return (
      user._id ||
      user.id ||
      user.email ||
      user.name ||
      null
    );
  };

  /*
    Get member's assigned color.
  */
  const getMemberColor = (user) => {
    const userId = getUserId(user);

    if (userId && memberColors[userId]) {
      return memberColors[userId];
    }

    return MEMBER_COLORS[0];
  };

  /*
    Get member's display name.
  */
  const getEditorName = (user) => {
    if (!user) {
      return "Unknown user";
    }

    return (
      user.name ||
      user.email ||
      "Unknown user"
    );
  };

  /*
    Get a readable description of changed lines.
  */
  const getLineDescription = (changes) => {
    if (!changes || changes.length === 0) {
      return "Full file version";
    }

    const lines = [];

    changes.forEach((change) => {
      if (
        change.startLine !== undefined &&
        change.endLine !== undefined
      ) {
        lines.push(change.startLine);
        lines.push(change.endLine);
      }
    });

    if (lines.length === 0) {
      return "Code changes";
    }

    const minLine = Math.min(...lines);
    const maxLine = Math.max(...lines);

    if (minLine === maxLine) {
      return `Line ${minLine}`;
    }

    return `Lines ${minLine}–${maxLine}`;
  };

  /*
    Save current file.
  */
  const saveFile = async () => {
    try {
      setSaving(true);
      setMessage("");

      const response = await fetch(
        `${API_URL}/files/${file._id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            content,
            changes: pendingChanges.current,
            action: "modified",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to save file"
        );
      }

      setMessage("Saved");

      pendingChanges.current = [];

      if (onFileSaved) {
        onFileSaved(data);
      }

      await loadHistory();

      setTimeout(() => {
        setMessage("");
      }, 2000);
    } catch (err) {
      console.error("Error saving file:", err);
      setMessage(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  /*
    Record Monaco changes.
  */
  const handleEditorChange = (value, event) => {
    setContent(value || "");
    setMessage("");

    if (event && event.changes) {
      const formattedChanges = event.changes.map(
        (change) => ({
          startLine: change.range.startLineNumber,
          startColumn: change.range.startColumn,
          endLine: change.range.endLineNumber,
          endColumn: change.range.endColumn,
          text: change.text,
        })
      );

      pendingChanges.current = [
        ...pendingChanges.current,
        ...formattedChanges,
      ];
    }
  };

  /*
    Load version history.
  */
  const loadHistory = async () => {
    if (!file) return;

    try {
      const response = await fetch(
        `${API_URL}/files/${file._id}/history`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to load history"
        );
      }

      const versions = Array.isArray(data)
        ? data
        : data.versions || [];

      setHistory(versions);
    } catch (err) {
      console.error("Error loading file history:", err);
      setMessage(`Error: ${err.message}`);
    }
  };

  /*
    Open / close Version History.
  */
  const toggleHistory = async () => {
    setShowHistory((previous) => !previous);

    if (!showHistory) {
      await loadHistory();
    }
  };

  /*
    View a specific old version.
  */
  const viewVersion = async (versionId) => {
    try {
      setLoadingVersion(true);

      const response = await fetch(
        `${API_URL}/files/${file._id}/versions/${versionId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to load version"
        );
      }

      setSelectedVersion(data);
    } catch (err) {
      console.error("Error loading version:", err);
      setMessage(`Error: ${err.message}`);
    } finally {
      setLoadingVersion(false);
    }
  };

  /*
    Apply colored line decorations to the read-only
    version preview.
  */
  const highlightVersionLines = useCallback(() => {
    const editor = versionEditorRef.current;

    if (!editor || !selectedVersion) {
      return;
    }

    // Remove previous decorations.
    versionDecorationsRef.current =
      editor.deltaDecorations(
        versionDecorationsRef.current,
        []
      );

    const changes = selectedVersion.changes || [];

    if (changes.length === 0) {
      return;
    }

    const user = selectedVersion.editedBy;

    const userId =
      user?._id ||
      user?.id ||
      user?.email ||
      user?.name;

    const memberColor =
      (userId && memberColors[userId]) ||
      MEMBER_COLORS[0];

    const decorations = changes
      .filter(
        (change) =>
          change.startLine !== undefined &&
          change.endLine !== undefined
      )
      .map((change) => ({
        range: {
          startLineNumber: Math.max(1, change.startLine),
          startColumn: 1,
          endLineNumber: Math.max(1, change.endLine),
          endColumn: 1,
        },
        options: {
          isWholeLine: true,
          className: `version-line-highlight ${memberColor.className}`,
          linesDecorationsClassName: `version-line-gutter ${memberColor.className}`,
          overviewRuler: {
            color: getRulerColor(memberColor.name),
            position: 1,
          },
        },
      }));

    versionDecorationsRef.current =
      editor.deltaDecorations([], decorations);
  }, [selectedVersion, memberColors]);

  /*
    Whenever selectedVersion changes, highlight its
    changed lines.
  */
  useEffect(() => {
    if (!selectedVersion) {
      return;
    }

    const timer = setTimeout(() => {
      highlightVersionLines();
    }, 50);

    return () => clearTimeout(timer);
  }, [selectedVersion, highlightVersionLines]);

  /*
    Restore an old version.
  */
  const restoreVersion = async (versionId) => {
    const confirmed = window.confirm(
      "Restore this version?\n\nYour current code will be preserved in version history before restoring."
    );

    if (!confirmed) {
      return;
    }

    try {
      setLoadingVersion(true);

      const response = await fetch(
        `${API_URL}/files/${file._id}/restore/${versionId}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to restore version"
        );
      }

      setContent(data.file.content || "");

      pendingChanges.current = [];

      setMessage("Version restored");

      if (onFileSaved) {
        onFileSaved(data.file);
      }

      await loadHistory();

      setSelectedVersion(null);

      setTimeout(() => {
        setMessage("");
      }, 2500);
    } catch (err) {
      console.error(
        "Error restoring file version:",
        err
      );

      setMessage(`Error: ${err.message}`);
    } finally {
      setLoadingVersion(false);
    }
  };

  /*
    Get selected code from Monaco.

    If the user has not selected any code,
    use the complete editor content.
  */
  const getCodeForAI = () => {
    const editor = editorRef.current;

    if (editor) {
      const selection = editor.getSelection();

      if (selection && !selection.isEmpty()) {
        const selectedCode =
          editor.getModel()?.getValueInRange(selection);

        if (selectedCode && selectedCode.trim()) {
          return selectedCode;
        }
      }
    }

    return content;
  };

  const copyAIResponse = async () => {
  try {
    await navigator.clipboard.writeText(aiResponse);
    setCopied(true);

    setTimeout(() => {
      setCopied(false);
    }, 2000);
  } catch (error) {
    console.error("Copy failed:", error);
    setAiError("Unable to copy. Please try again.");
  }
};

  /*
    Send a request to the Gemini backend.
  */
  const runAI = async (action) => {
    if (aiLoading) return;

    const instruction = aiPrompt.trim();

    // Project-aware AI
    if (action === "project") {
      if (!projectId) {
        setAiError(
          "Project ID is missing. Please reopen the project."
        );
        setAiResponse("");
        return;
      }

      if (!instruction) {
        setAiError("Enter a question about your project.");
        setAiResponse("");
        return;
      }

      try {
        setAiLoading(true);
        setAiError("");
        setAiResponse("");
        setAiAction(action);

        const response = await fetch(PROJECT_AI_API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            projectId,
            prompt: instruction,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to analyze the project."
          );
        }

        setAiResponse(
          data.response || "The AI returned an empty response."
        );
      } catch (err) {
        console.error("Project AI error:", err);
        setAiError(err.message || "Something went wrong.");
      } finally {
        setAiLoading(false);
      }

      return;
    }


    // Project-aware AI Impact Analyzer
    if (action === "impact") {
      if (!projectId || !file?._id) {
        setAiError(
          "Project or file information is missing. Please reopen the file."
        );
        setAiResponse("");
        return;
      }

      if (!content.trim()) {
        setAiError("There is no file content to analyze.");
        setAiResponse("");
        return;
      }

      if (content.length > 12000) {
        setAiError(
          "The file exceeds the 12,000-character analysis limit."
        );
        setAiResponse("");
        return;
      }

      try {
        setAiLoading(true);
        setAiError("");
        setAiResponse("");
        setAiAction(action);

        const response = await fetch(IMPACT_AI_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            projectId,
            fileId: file._id,
            code: content,
            instructions: instruction,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to analyze file impact."
          );
        }

        setAiResponse(
          data.response || "The AI returned an empty analysis."
        );
      } catch (err) {
        console.error("AI Impact Analyzer error:", err);
        setAiError(
          err.message || "Something went wrong during impact analysis."
        );
      } finally {
        setAiLoading(false);
      }

      return;
    }


    // Existing four AI actions
    const code = getCodeForAI();

    if (action === "generate" && !instruction) {
      setAiError(
        "Enter a description of the code you want to generate."
      );
      setAiResponse("");
      return;
    }

    if (action !== "generate" && !code.trim()) {
      setAiError(
        "There is no code to analyze. Add some code first."
      );
      setAiResponse("");
      return;
    }

    let prompt = "";

    if (action === "generate") {
      prompt = `
File name: ${file.path}

User request:
${instruction}

${code.trim()
  ? `Existing file content for context:\n${code}`
  : "There is no existing code context."}
`;
    } else {
      prompt = `
File name: ${file.path}

${instruction
  ? `Additional user instructions:\n${instruction}\n`
  : ""}

Code to analyze:
\`\`\`${file.language || ""}
${code}
\`\`\`
`;
    }

    if (prompt.length > 12000) {
      setAiError(
        "The selected code and instructions exceed the 12,000-character limit. Select a smaller section of code and try again."
      );
      setAiResponse("");
      return;
    }

    try {
      setAiLoading(true);
      setAiError("");
      setAiResponse("");
      setAiAction(action);

      if (action === "review") {
        const reviewCode = getCodeForAI();

        if (!reviewCode || !reviewCode.trim()) {
          setAiError("Select some code or open a file before starting the review.");
          setAiResponse("");
          return;
        }

        try {
          setAiLoading(true);
          setAiError("");
          setAiResponse("");
          setAiAction(action);

          const response = await fetch(REVIEW_AI_API_URL, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              code: reviewCode,
              filePath: file.path || file.fileName || "Open file",
              language: file.language || "unknown",
              instructions: instruction,
            }),
          });

          const data = await response.json();

          if (!response.ok) {
            throw new Error(
              data.message || "Unable to review the code."
            );
          }

          setAiResponse(
            data.response || "The AI returned an empty review."
          );
        } catch (err) {
          console.error("AI code review error:", err);
          setAiError(err.message || "Something went wrong during code review.");
        } finally {
          setAiLoading(false);
        }

        return;
      }
      const response = await fetch(AI_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action,
          prompt,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to get an AI response."
        );
      }

      setAiResponse(
        data.response || "The AI returned an empty response."
      );
    } catch (err) {
      console.error("AI assistant error:", err);
      setAiError(err.message || "Something went wrong.");
    } finally {
      setAiLoading(false);
    }
  };

  /*
    Empty state.
  */
  if (!file) {
    return (
      <div className="editor-empty">
        <div>
          <div className="editor-empty-icon">
            {"</>"}
          </div>

          <h2>No file selected</h2>

          <p>
            Select a file from the explorer to start coding.
          </p>
        </div>
      </div>
    );
  }

  /*
    Main editor.
  */
  return (
    <div className="code-editor">

      {/* ---------------- HEADER ---------------- */}

      <div className="editor-header">

        <div className="editor-file-name">
          <span>📄</span>
          <span>{file.path}</span>
        </div>

        <div className="editor-actions">

          {message && (
            <span className="save-message">
              {message}
            </span>
          )}

          <button
            type="button"
            className={`ai-toggle-button ${showAI ? "active" : ""}`}
            onClick={() => setShowAI((previous) => !previous)}
          >
            ✨ AI Assistant
          </button>

          <button
            type="button"
            className="history-button"
            onClick={toggleHistory}
          >
            ↻ History
          </button>

          <button
            type="button"
            onClick={saveFile}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </button>

        </div>
      </div>

      {/* ---------------- WORKSPACE ---------------- */}

      <div className="editor-workspace">

        {/* ---------------- NORMAL EDITOR ---------------- */}

        <div className="editor-container">
          <Editor
            height="100%"
            language={file.language || "plaintext"}
            value={content}
            onChange={handleEditorChange}
            onMount={(editor) => {
              editorRef.current = editor;
            }}
            theme="vs-dark"
            options={{
              minimap: {
                enabled: true,
              },

              fontSize: 14,

              automaticLayout: true,

              wordWrap: "on",

              tabSize: 2,

              padding: {
                top: 10,
              },
            }}
          />
        </div>

        {/* ---------------- AI ASSISTANT PANEL ---------------- */}

        {showAI && (
          <div className="ai-panel">

            <div className="ai-panel-header">
              <div>
                <h3>✨ CollabSpace AI</h3>
                <span>AI coding assistant</span>
              </div>

              <button
                type="button"
                className="ai-close-button"
                onClick={() => setShowAI(false)}
                aria-label="Close AI assistant"
              >
                ×
              </button>
            </div>

            <div className="ai-panel-content">

              <p className="ai-intro">
                Choose an action to work with your code.
                Select specific lines in the editor to analyze
                only that section.
              </p>

              <div className="ai-action-grid">
                {AI_ACTIONS.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    className={
                      aiAction === action.id
                        ? "ai-action-button selected"
                        : "ai-action-button"
                    }
                    onClick={() => {
                      setAiAction(action.id);
                      setAiError("");
                    }}
                    disabled={aiLoading}
                  >
                    <span>{action.icon}</span>
                    {action.label}
                  </button>
                ))}
              </div>

              <div className="ai-action-description" aria-live="polite">
  <strong>
    {AI_ACTION_DESCRIPTIONS[aiAction]?.title}
  </strong>

  <p>
    {AI_ACTION_DESCRIPTIONS[aiAction]?.description}
  </p>
</div>

              <label
                className="ai-prompt-label"
                htmlFor="ai-prompt"
              >
                {aiAction === "project"
                  ? "Ask a question about your entire project"
                  : aiAction === "generate"
                  ? "Describe what you want to generate"
                  : "Additional instructions (optional)"}
              </label>

              <textarea
                id="ai-prompt"
                className="ai-prompt-input"
                value={aiPrompt}
                onChange={(event) =>
                  setAiPrompt(event.target.value)
                }
                placeholder={
  aiAction === "project"
    ? "Ask a question about your project..."
    : aiAction === "generate"
    ? "Describe what code you want to generate..."
    : aiAction === "impact"
    ? "Example: What could break if I change this file's exported functions?"
    : "Additional instructions (optional)"
}
                rows={4}
                disabled={aiLoading}
              />

              <button
                type="button"
                className="ai-run-button"
                onClick={() => runAI(aiAction)}
                disabled={aiLoading}
              >
                {aiLoading
                  ? "Thinking..."
                  : `Run ${
                      AI_ACTIONS.find(
                        (item) => item.id === aiAction
                      )?.label || "AI"
                    }`}
              </button>

              {aiLoading && (
                <div className="ai-loading">
                  <span className="ai-loading-dot" />
                  Gemini is processing your request...
                </div>
              )}

              {aiError && (
                <div className="ai-error">
                  {aiError}
                </div>
              )}

              {aiResponse && (
                <div className="ai-response-section">
                  <div className="ai-response-header">
                    <strong>AI Response</strong>

                    <button
  type="button"
  className={`ai-copy-button ${copied ? "copied" : ""}`}
  onClick={copyAIResponse}
>
  {copied ? "✓ Copied!" : "Copy"}
</button>
                  </div>

                  <pre className="ai-response">
                    {aiResponse}
                  </pre>
                </div>
              )}

            </div>
          </div>
        )}

        {/* ---------------- HISTORY PANEL ---------------- */}

        {showHistory && (
          <div className="history-panel">

            <div className="history-header">

              <div>
                <h3>Version History</h3>

                <span>
                  {history.length} saved version
                  {history.length !== 1 ? "s" : ""}
                </span>
              </div>

              <button
                type="button"
                className="history-close"
                onClick={() => {
                  setShowHistory(false);
                  setSelectedVersion(null);
                }}
              >
                ×
              </button>

            </div>

            {/* ---------------- VERSION LIST ---------------- */}

            <div className="history-list">

              {history.length === 0 ? (
                <div className="history-empty">
                  <div className="history-empty-icon">
                    🕘
                  </div>

                  <p>No saved versions yet.</p>

                  <span>
                    Save the file to create a version.
                  </span>
                </div>
              ) : (
                history.map((version) => {
                  const color =
                    getMemberColor(version.editedBy);

                  const editorName =
                    getEditorName(version.editedBy);

                  return (
                    <div
                      key={version._id}
                      className="history-item"
                    >

                      <div
                        className={`history-color-dot ${color.className}`}
                      />

                      <div className="history-item-content">

                        <div className="history-user">
                          {editorName}
                        </div>

                        <div className="history-time">
                          {new Date(
                            version.createdAt
                          ).toLocaleString()}
                        </div>

                        <div className="history-lines">
                          {getLineDescription(version.changes)}
                        </div>

                        <div className="history-action">
                          {version.action === "restored"
                            ? "Restored version"
                            : version.action === "created"
                            ? "Created file"
                            : "Modified file"}
                        </div>

                        <div className="history-buttons">

                          <button
                            type="button"
                            onClick={() =>
                              viewVersion(version._id)
                            }
                          >
                            View
                          </button>

                          <button
                            type="button"
                            className="restore-button"
                            onClick={() =>
                              restoreVersion(version._id)
                            }
                            disabled={loadingVersion}
                          >
                            Restore
                          </button>

                        </div>

                      </div>
                    </div>
                  );
                })
              )}

            </div>

            {/* ---------------- VERSION PREVIEW ---------------- */}

            {selectedVersion && (
              <div className="version-preview">

                <div className="version-preview-header">

                  <div>
                      <strong>
                      {getEditorName(selectedVersion.editedBy)}
                    </strong>

                    <span>
                      {new Date(
                        selectedVersion.createdAt
                      ).toLocaleString()}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedVersion(null)
                    }
                  >
                    ×
                  </button>

                </div>

                <div className="version-preview-info">

                  <span
                    className={`version-member-badge ${
                      getMemberColor(
                        selectedVersion.editedBy
                      ).className
                    }`}
                  >
                    {"• "}
                    {getEditorName(selectedVersion.editedBy)}
                  </span>

                  <span>
                    {getLineDescription(
                      selectedVersion.changes
                    )}
                  </span>

                </div>

                {/* READ-ONLY MONACO VERSION VIEW */}

                <div className="version-editor-container">

                  <Editor
                    height="100%"
                    language={file.language || "plaintext"}
                    value={selectedVersion.content || ""}
                    theme="vs-dark"
                    onMount={(editor) => {
                      versionEditorRef.current = editor;

                      setTimeout(() => {
                        highlightVersionLines();
                      }, 50);
                    }}
                    options={{
                      readOnly: true,

                      minimap: {
                        enabled: false,
                      },

                      fontSize: 13,

                      automaticLayout: true,

                      wordWrap: "on",

                      tabSize: 2,

                      padding: {
                        top: 10,
                      },

                      folding: true,

                      lineNumbers: "on",

                      scrollBeyondLastLine: false,

                      renderLineHighlight: "none",
                    }}
                  />

                </div>

              </div>
            )}

          </div>
        )}

      </div>
    </div>
  );
};

export default CodeEditor;