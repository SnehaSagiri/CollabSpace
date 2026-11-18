import React, { useEffect, useRef, useState } from "react";
import "./CodeEditor.css";
import Editor from "@monaco-editor/react";

const API_URL = "http://localhost:5000/api/projects";

/*
  Colors used for project members.

  The color is assigned based on the order in which a member
  first appears in the project's version history.

  This means:
  Sneha -> purple
  Pavani -> blue
  next member -> green
  next -> orange
  etc.
*/
const MEMBER_COLORS = [
  {
    name: "Purple",
    className: "member-purple",
  },
  {
    name: "Blue",
    className: "member-blue",
  },
  {
    name: "Green",
    className: "member-green",
  },
  {
    name: "Orange",
    className: "member-orange",
  },
  {
    name: "Red",
    className: "member-red",
  },
  {
    name: "Pink",
    className: "member-pink",
  },
  {
    name: "Cyan",
    className: "member-cyan",
  },
  {
    name: "Yellow",
    className: "member-yellow",
  },
  {
    name: "Indigo",
    className: "member-indigo",
  },
  {
    name: "Teal",
    className: "member-teal",
  },
  {
    name: "Coral",
    className: "member-coral",
  },
  {
    name: "Violet",
    className: "member-violet",
  },
];

const CodeEditor = ({ file, token, onFileSaved }) => {
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const [selectedVersion, setSelectedVersion] = useState(null);
  const [loadingVersion, setLoadingVersion] = useState(false);

  const [memberColors, setMemberColors] = useState({});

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
    }
  }, [file]);

  /*
    Assign stable colors to members.

    We process versions from OLDEST -> NEWEST.

    Example:

    Sneha appears first
      -> Purple

    Pavani appears second
      -> Blue

    If a new member joins later:
      -> Green

    Existing members keep their original colors.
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

    If the member doesn't exist in the history map yet,
    return the first color as a fallback.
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

      // Clear changes after successful save.
      pendingChanges.current = [];

      if (onFileSaved) {
        onFileSaved(data);
      }

      /*
        Refresh history after saving so the new version
        immediately appears in Version History.
      */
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

    Monaco gives us:
      startLineNumber
      startColumn
      endLineNumber
      endColumn
      text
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

      /*
        Backend normally returns an array.

        This also supports:
        { versions: [...] }
      */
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
  // Open/close the panel immediately.
  setShowHistory((previous) => !previous);

  // When opening, load the latest history.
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
  const highlightVersionLines = () => {
    const editor = versionEditorRef.current;

    if (!editor || !selectedVersion) {
      return;
    }

    /*
      Remove old decorations first.
    */
    versionDecorationsRef.current =
      editor.deltaDecorations(
        versionDecorationsRef.current,
        []
      );

    const changes = selectedVersion.changes || [];

    if (changes.length === 0) {
      return;
    }

    const memberColor = getMemberColor(
      selectedVersion.editedBy
    );

    /*
      Create a decoration for every changed line range.
    */
    const decorations = changes
      .filter(
        (change) =>
          change.startLine !== undefined &&
          change.endLine !== undefined
      )
      .map((change) => ({
        range: {
          startLineNumber: Math.max(
            1,
            change.startLine
          ),
          startColumn: 1,
          endLineNumber: Math.max(
            1,
            change.endLine
          ),
          endColumn: 1,
        },

        options: {
          isWholeLine: true,

          className:
            `version-line-highlight ${memberColor.className}`,

          linesDecorationsClassName:
            `version-line-gutter ${memberColor.className}`,

          overviewRuler: {
            color: getRulerColor(
              memberColor.name
            ),
            position: 1,
          },
        },
      }));

    versionDecorationsRef.current =
      editor.deltaDecorations(
        [],
        decorations
      );
  };

  /*
    Monaco needs actual colors for the overview ruler.
  */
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

  /*
    Whenever selectedVersion changes, highlight its
    changed lines.
  */
  useEffect(() => {
    if (!selectedVersion) {
      return;
    }

    /*
      Small delay gives Monaco time to mount when the
      View panel opens for the first time.
    */
    const timer = setTimeout(() => {
      highlightVersionLines();
    }, 50);

    return () => clearTimeout(timer);
  }, [selectedVersion, memberColors]);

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

      /*
        Update the editor with restored content.
      */
      setContent(data.file.content || "");

      pendingChanges.current = [];

      setMessage("Version restored");

      /*
        Refresh parent component.
      */
      if (onFileSaved) {
        onFileSaved(data.file);
      }

      /*
        Refresh history so the restore action appears.
      */
      await loadHistory();

      /*
        Close the old version preview.
      */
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

        <div
          className={
            showHistory
              ? "editor-container editor-container-with-history"
              : "editor-container"
          }
        >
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
                    getMemberColor(
                      version.editedBy
                    );

                  const editorName =
                    getEditorName(
                      version.editedBy
                    );

                  return (
                    <div
                      key={version._id}
                      className="history-item"
                    >

                      {/* Member color indicator */}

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
                          {getLineDescription(
                            version.changes
                          )}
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
                              viewVersion(
                                version._id
                              )
                            }
                          >
                            View
                          </button>

                          <button
                            type="button"
                            className="restore-button"
                            onClick={() =>
                              restoreVersion(
                                version._id
                              )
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
                      {getEditorName(
                        selectedVersion.editedBy
                      )}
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
                    ●{" "}
                    {getEditorName(
                      selectedVersion.editedBy
                    )}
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
                    language={
                      file.language ||
                      "plaintext"
                    }
                    value={
                      selectedVersion.content ||
                      ""
                    }
                    theme="vs-dark"
                    onMount={(editor) => {
                      versionEditorRef.current =
                        editor;

                      /*
                        Highlight lines immediately
                        after Monaco mounts.
                      */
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

                      renderLineHighlight:
                        "none",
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