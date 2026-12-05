import { API_BASE_URL } from "../config/api";

import React, { useCallback, useEffect, useRef, useState } from "react";
import "./FileExplorer.css";

const API_URL = `${API_BASE_URL}/api/projects`;

const FileExplorer = ({ projectId, token, onFileSelect, selectedFile }) => {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newFileName, setNewFileName] = useState("");
  const [showNewFile, setShowNewFile] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");

  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedFolders, setExpandedFolders] = useState({});

  const zipInputRef = useRef(null);
  const searchInputRef = useRef(null);

  const fetchFiles = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/${projectId}/files`, {
        headers: { Authorization: `Bearer ${token}` },
      });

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
  }, [projectId, token]);

  useEffect(() => {
    if (projectId && token) fetchFiles();
  }, [projectId, token, fetchFiles]);

  // ZIP UPLOAD
  const uploadZip = async (event) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith(".zip")) {
      setError("Please select a ZIP file.");
      event.target.value = "";
      return;
    }

    try {
      setError("");
      setUploadMessage("");
      setUploading(true);

      const formData = new FormData();
      formData.append("files", selectedFile);

      const response = await fetch(`${API_URL}/${projectId}/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to upload ZIP");
      }

      await fetchFiles();

      setUploadMessage(
        `Import completed! ${data.uploadedCount ?? data.files?.length ?? 0} files imported, ${data.skippedCount ?? 0} skipped.`
      );
    } catch (err) {
      console.error("ZIP upload error:", err);
      setError(err.message);
    } finally {
      setUploading(false);
      if (zipInputRef.current) zipInputRef.current.value = "";
    }
  };

  // CREATE FILE
  const createFile = async () => {
    const trimmedName = newFileName.trim();
    if (!trimmedName) return;

    try {
      setError("");

      const response = await fetch(`${API_URL}/${projectId}/files`, {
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
      });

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

  // DELETE FILE
  const deleteFile = async (file) => {
    const confirmed = window.confirm(`Delete "${file.path}"?`);
    if (!confirmed) return;

    try {
      setError("");

      const response = await fetch(`${API_URL}/files/${file._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete file");
      }

      setFiles((previousFiles) =>
        previousFiles.filter((item) => item._id !== file._id)
      );

      if (selectedFile?._id === file._id) {
        onFileSelect(null);
      }
    } catch (err) {
      console.error("Error deleting file:", err);
      setError(err.message);
    }
  };

  // BUILD A NESTED FOLDER TREE FROM FILE PATHS
  const fileTree = buildFileTree(files);

  // FILTER THE TREE WHILE KEEPING MATCHING FILES INSIDE THEIR FOLDERS
  const visibleTree = filterFolder(fileTree, searchQuery.trim().toLowerCase());

  const toggleFolder = (folderPath) => {
    setExpandedFolders((previous) => ({
      ...previous,
      [folderPath]: !previous[folderPath],
    }));
  };

  const renderFolder = (folder, parentPath = "", depth = 0) => {
    const folderPath = parentPath
      ? `${parentPath}/${folder.name}`
      : folder.name;

    const isSearching = searchQuery.trim().length > 0;
    const isExpanded = isSearching || expandedFolders[folderPath] === true;

    const sortedFolders = Object.values(folder.folders).sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    const sortedFiles = [...folder.files].sort((a, b) =>
      a.fileName.localeCompare(b.fileName)
    );

    return (
      <React.Fragment key={folderPath}>
        {folder.name !== "CollabSpace" && (
          <button
            type="button"
            className="tree-folder-row"
            style={{ paddingLeft: `${12 + depth * 16}px` }}
            onClick={() => toggleFolder(folderPath)}
          >
            <span className="tree-chevron">
              {isExpanded ? "⌄" : "›"}
            </span>
            <span className="tree-folder-icon">
              {isExpanded ? "📂" : "📁"}
            </span>
            <span className="tree-folder-name">{folder.name}</span>
          </button>
        )}

        {(folder.name === "CollabSpace" || isExpanded) && (
          <div className="tree-children">
            {sortedFolders.map((childFolder) =>
              renderFolder(
                childFolder,
                folder.name === "CollabSpace"
                  ? ""
                  : folderPath,
                folder.name === "CollabSpace" ? depth : depth + 1
              )
            )}

            {sortedFiles.map((file) => (
              <div
                key={file._id}
                className={`file-item tree-file-row ${
                  selectedFile?._id === file._id ? "selected" : ""
                }`}
                style={{
                  paddingLeft: `${30 + depth * 16}px`,
                }}
              >
                <button
                  type="button"
                  className="file-name-button"
                  onClick={() => onFileSelect(file)}
                  title={file.path}
                >
                  <span className="file-icon">
                    {getFileIcon(file.fileName)}
                  </span>
                  <span className="file-name">{file.fileName}</span>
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
      </React.Fragment>
    );
  };

  return (
    <div className="file-explorer">
      {/* HEADER */}
      <div className="file-explorer-header">
        <span>EXPLORER</span>
      </div>

      {/* ACTION BUTTONS */}
      <div className="file-explorer-actions">
        <button
          type="button"
          className="explorer-action-button"
          onClick={() => setShowNewFile(!showNewFile)}
        >
          <span className="action-icon">+</span>
          <span>New File</span>
        </button>

        <button
          type="button"
          className="explorer-action-button"
          onClick={() => zipInputRef.current?.click()}
          disabled={uploading}
        >
          <span className="action-icon">ZIP</span>
          <span>{uploading ? "Importing..." : "Import ZIP"}</span>
        </button>

        <input
          ref={zipInputRef}
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          style={{ display: "none" }}
          onChange={uploadZip}
        />
      </div>

      {/* NEW FILE INPUT */}
      {showNewFile && (
        <div className="new-file-box">
          <input
            type="text"
            placeholder="e.g. src/App.jsx"
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") createFile();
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

      {uploading && (
        <div className="file-message">
          Uploading and extracting ZIP... Please wait.
        </div>
      )}

      {uploadMessage && (
        <div className="file-message">{uploadMessage}</div>
      )}

      {error && <div className="file-error">{error}</div>}

      {/* PROJECT FILES HEADER AND SEARCH */}
      <div className="file-section-header">
        <span>PROJECT FILES</span>

        <div className="file-section-tools">
          <span>{files.length} files</span>

          <button
            type="button"
            className="file-search-toggle"
            title="Search files"
            onClick={() => {
              setShowSearch((previous) => !previous);
              setSearchQuery("");
              setTimeout(() => searchInputRef.current?.focus(), 0);
            }}
          >
            {showSearch ? "×" : "⌕"}
          </button>
        </div>
      </div>

      {showSearch && (
        <div className="file-search-box">
          <span>⌕</span>
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search files and folders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearchQuery("");
                setShowSearch(false);
              }
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              title="Clear search"
            >
              ×
            </button>
          )}
        </div>
      )}

      {/* FILE TREE */}
      {loading ? (
        <div className="file-message">Loading files...</div>
      ) : files.length === 0 ? (
        <div className="file-message">
          No files yet.
          <br />
          Create a new file or import a ZIP archive.
        </div>
      ) : !visibleTree ? (
        <div className="file-message">No matching files found.</div>
      ) : (
        <div className="file-list">
          {renderFolder(visibleTree)}
        </div>
      )}
    </div>
  );
};

// CREATE THE FOLDER TREE
const buildFileTree = (files) => {
  const root = {
    name: "CollabSpace",
    folders: {},
    files: [],
  };

  files.forEach((file) => {
    const segments = (file.path || file.fileName || "")
      .replace(/\\/g, "/")
      .split("/")
      .filter(Boolean);

    if (segments[0]?.toLowerCase() === "collabspace") {
      segments.shift();
    }

    if (segments.length === 0) return;

    let currentFolder = root;

    segments.slice(0, -1).forEach((folderName) => {
      if (!currentFolder.folders[folderName]) {
        currentFolder.folders[folderName] = {
          name: folderName,
          folders: {},
          files: [],
        };
      }

      currentFolder = currentFolder.folders[folderName];
    });

    currentFolder.files.push({
      ...file,
      fileName: file.fileName || segments[segments.length - 1],
    });
  });

  return root;
};

// FILTER FOLDERS AND FILES FOR SEARCH
const filterFolder = (folder, query) => {
  if (!query) return folder;

  const folderMatches = folder.name.toLowerCase().includes(query);

  if (folderMatches) return folder;

  const matchingFiles = folder.files.filter((file) =>
    `${file.fileName} ${file.path}`.toLowerCase().includes(query)
  );

  const matchingFolders = {};

  Object.entries(folder.folders).forEach(([name, child]) => {
    const filteredChild = filterFolder(child, query);

    if (filteredChild) {
      matchingFolders[name] = filteredChild;
    }
  });

  if (
    matchingFiles.length === 0 &&
    Object.keys(matchingFolders).length === 0
  ) {
    return null;
  }

  return {
    ...folder,
    files: matchingFiles,
    folders: matchingFolders,
  };
};

const getLanguage = (fileName) => {
  const extension = fileName.split(".").pop().toLowerCase();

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
  const extension = fileName.split(".").pop().toLowerCase();

  const icons = {
    js: "JS",
    jsx: "JS",
    ts: "TS",
    tsx: "TS",
    py: "PY",
    java: "JAVA",
    html: "HTML",
    css: "CSS",
    json: "{}",
    md: "MD",
  };

  return icons[extension] || "FILE";
};

export default FileExplorer;
