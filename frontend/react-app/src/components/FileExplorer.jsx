import React, { useEffect, useState } from "react";
import "./FileExplorer.css";
const API_URL = "http://localhost:5000/api/projects";

const FileExplorer = ({ projectId, token, onFileSelect, selectedFile }) => {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newFileName, setNewFileName] = useState("");
  const [showNewFile, setShowNewFile] = useState(false);
  const [error, setError] = useState("");

  const fetchFiles = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/${projectId}/files`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch files");
      }

      setFiles(data);
    } catch (err) {
      console.error("Error fetching files:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId && token) {
      fetchFiles();
    }
  }, [projectId, token]);

  const createFile = async () => {
    const trimmedName = newFileName.trim();

    if (!trimmedName) {
      return;
    }

    try {
      setError("");

      const response = await fetch(
        `${API_URL}/${projectId}/files`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fileName: trimmedName.split("/").pop(),
            path: trimmedName,
            content: "",
            language: getLanguage(trimmedName),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to create file");
      }

      setFiles((previousFiles) => [...previousFiles, data]);

      setNewFileName("");
      setShowNewFile(false);

      onFileSelect(data);
    } catch (err) {
      console.error("Error creating file:", err);
      setError(err.message);
    }
  };

  const deleteFile = async (file) => {
    const confirmed = window.confirm(
      `Delete "${file.path}"?`
    );

    if (!confirmed) {
      return;
    }

    try {
      setError("");

      const response = await fetch(
        `${API_URL}/files/${file._id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete file");
      }

      setFiles((previousFiles) =>
        previousFiles.filter(
          (item) => item._id !== file._id
        )
      );

      if (selectedFile?._id === file._id) {
        onFileSelect(null);
      }
    } catch (err) {
      console.error("Error deleting file:", err);
      setError(err.message);
    }
  };

  return (
    <div className="file-explorer">
      <div className="file-explorer-header">
        <span>EXPLORER</span>

        <button
          type="button"
          onClick={() => setShowNewFile(!showNewFile)}
          title="New File"
        >
          +
        </button>
      </div>

      {showNewFile && (
        <div className="new-file-box">
          <input
            type="text"
            placeholder="e.g. src/App.jsx"
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                createFile();
              }

              if (e.key === "Escape") {
                setShowNewFile(false);
                setNewFileName("");
              }
            }}
            autoFocus
          />

          <button type="button" onClick={createFile}>
            Create
          </button>
        </div>
      )}

      {error && (
        <div className="file-error">
          {error}
        </div>
      )}

      {loading ? (
        <div className="file-message">
          Loading files...
        </div>
      ) : files.length === 0 ? (
        <div className="file-message">
          No files yet.
          <br />
          Click + to create one.
        </div>
      ) : (
        <div className="file-list">
          {files.map((file) => (
            <div
              key={file._id}
              className={`file-item ${
                selectedFile?._id === file._id
                  ? "selected"
                  : ""
              }`}
            >
              <button
                type="button"
                className="file-name-button"
                onClick={() => onFileSelect(file)}
              >
                <span className="file-icon">
                  {getFileIcon(file.fileName)}
                </span>

                <span className="file-name">
                  {file.path}
                </span>
              </button>

              <button
                type="button"
                className="delete-file-button"
                onClick={() => deleteFile(file)}
                title="Delete file"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const getLanguage = (fileName) => {
  const extension = fileName
    .split(".")
    .pop()
    .toLowerCase();

  const languages = {
    js: "javascript",
    jsx: "javascript",
    ts: "typescript",
    tsx: "typescript",
    py: "python",
    java: "java",
    c: "c",
    cpp: "cpp",
    h: "cpp",
    html: "html",
    css: "css",
    json: "json",
    md: "markdown",
    sql: "sql",
    xml: "xml",
    sh: "shell",
  };

  return languages[extension] || "plaintext";
};

const getFileIcon = (fileName) => {
  const extension = fileName
    .split(".")
    .pop()
    .toLowerCase();

  const icons = {
    js: "JS",
    jsx: "JS",
    ts: "TS",
    tsx: "TS",
    py: "PY",
    java: "☕",
    html: "HTML",
    css: "CSS",
    json: "{}",
    md: "MD",
  };

  return icons[extension] || "📄";
};

export default FileExplorer;