import { API_BASE_URL } from "../config/api";

import React, { useCallback, useEffect, useState } from "react";
import {
  Upload,
  Search,
  FileImage,
  FileCode2,
  FileArchive,
  FileSpreadsheet,
  FileText,
  File,
  FileType,
  Eye,
  Download,
  Trash2,
  X,
} from "lucide-react";

import "./FileUploads.css";

const API_URL = `${API_BASE_URL}/api/projects`;

const FileUploads = ({ projectId, token, onOpenFile }) => {
  const [files, setFiles] = useState([]);
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [previewFile, setPreviewFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  // =====================================================
  // FETCH FILES
  // =====================================================

  const fetchFiles = useCallback(async () => {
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
  }, [projectId, token]);

  useEffect(() => {
    if (projectId && token) {
      fetchFiles();
    }
  }, [projectId, token, fetchFiles]);

  // =====================================================
  // UPLOAD
  // =====================================================

  const handleUpload = async (event) => {
    const selectedFiles = Array.from(event.target.files);

    if (!selectedFiles.length) return;

    try {
      setUploading(true);
      setError("");

      const formData = new FormData();

      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });

      const paths = selectedFiles.map(
        (file) => file.webkitRelativePath || file.name
      );

      formData.append("paths", JSON.stringify(paths));

      const response = await fetch(
        `${API_URL}/${projectId}/upload`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Upload failed");
      }

      await fetchFiles();

      event.target.value = "";
    } catch (err) {
      console.error("Upload error:", err);
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  // =====================================================
  // DELETE
  // =====================================================

  const handleDelete = async (fileId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this file?"
    );

    if (!confirmed) return;

    try {
      setError("");

      const response = await fetch(
        `${API_URL}/files/${fileId}`,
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
        previousFiles.filter((file) => file._id !== fileId)
      );
    } catch (err) {
      console.error("Delete error:", err);
      setError(err.message);
    }
  };

  // =====================================================
  // DOWNLOAD
  // =====================================================

  const handleDownload = async (file) => {
    try {
      setError("");

      const response = await fetch(
        `${API_URL}/files/${file._id}/download`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Download failed");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = file.fileName;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download error:", err);
      setError(err.message);
    }
  };

  // =====================================================
  // PREVIEW
  // =====================================================

  const handlePreview = async (file) => {
    try {
      setError("");

      const response = await fetch(
        `${API_URL}/files/${file._id}/preview`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Preview failed");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      if (previewUrl) {
        window.URL.revokeObjectURL(previewUrl);
      }

      setPreviewFile(file);
      setPreviewUrl(url);
    } catch (err) {
      console.error("Preview error:", err);
      setError(err.message);
    }
  };

  // =====================================================
  // OPEN FILE
  // =====================================================

  const handleOpenFile = (file) => {
    if (file.isBinary) {
      handlePreview(file);
      return;
    }

    if (onOpenFile) {
      onOpenFile(file);
    }
  };

  // =====================================================
  // CLOSE PREVIEW
  // =====================================================

  const closePreview = () => {
    if (previewUrl) {
      window.URL.revokeObjectURL(previewUrl);
    }

    setPreviewUrl(null);
    setPreviewFile(null);
  };

  // =====================================================
  // FILE ICONS
  // =====================================================

  const getFileIcon = (file) => {
    const extension = file.fileName
      ?.split(".")
      .pop()
      ?.toLowerCase();

    if (
      ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(extension)
    ) {
      return <FileImage />;
    }

    if (extension === "pdf") {
      return <FileType />;
    }

    if (
      ["js", "jsx", "ts", "tsx", "py", "java", "c", "cpp", "h", "hpp"].includes(
        extension
      )
    ) {
      return <FileCode2 />;
    }

    if (["zip", "rar", "7z"].includes(extension)) {
      return <FileArchive />;
    }

    if (["doc", "docx"].includes(extension)) {
      return <FileText />;
    }

    if (["xls", "xlsx", "csv"].includes(extension)) {
      return <FileSpreadsheet />;
    }

    return <File />;
  };

  // =====================================================
  // FILE SIZE
  // =====================================================

  const formatSize = (bytes) => {
    if (!bytes) return "0 B";

    const units = ["B", "KB", "MB", "GB"];

    const index = Math.floor(
      Math.log(bytes) / Math.log(1024)
    );

    return `${(
      bytes / Math.pow(1024, index)
    ).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
  };

  // =====================================================
  // FILTER
  // =====================================================

  const filteredFiles = files.filter((file) => {
    const searchText = search.toLowerCase();

    return (
      file.fileName?.toLowerCase().includes(searchText) ||
      file.path?.toLowerCase().includes(searchText)
    );
  });

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="collab-file-uploads">

      {/* HEADER */}
      <div className="collab-file-uploads__header">
        <div>
          <h2 className="collab-file-uploads__title">
            Project Files
          </h2>

          <p className="collab-file-uploads__subtitle">
            Upload and manage your project files.
          </p>
        </div>

        <label className="collab-file-uploads__upload-label">
          <Upload size={17} strokeWidth={2} />

          {uploading ? "Uploading..." : "Upload Files"}

          <input
            type="file"
            multiple
            onChange={handleUpload}
            disabled={uploading}
            hidden
          />
        </label>
      </div>

      {/* ERROR */}
      {error && (
        <div className="collab-file-uploads__error">
          {error}
        </div>
      )}

      {/* SEARCH */}
      <div className="collab-file-uploads__search">
        <Search
          size={18}
          className="collab-file-uploads__search-icon"
        />

        <input
          className="collab-file-uploads__search-input"
          type="text"
          placeholder="Search files..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {/* CONTENT */}
      {loading ? (
        <div className="collab-file-uploads__loading">
          Loading files...
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className="collab-file-uploads__empty">
          {search
            ? "No matching files found."
            : "No files uploaded yet."}
        </div>
      ) : (
        <div className="collab-file-uploads__list">
          {filteredFiles.map((file) => (
            <div
              key={file._id}
              className="collab-file-uploads__item"
            >

              {/* FILE INFO */}
              <div className="collab-file-uploads__main">

                <div className="collab-file-uploads__icon">
                  {getFileIcon(file)}
                </div>

                <div className="collab-file-uploads__info">

                  <strong className="collab-file-uploads__name">
                    {file.fileName}
                  </strong>

                  <span className="collab-file-uploads__path">
                    {file.path || file.fileName}
                  </span>

                  <small className="collab-file-uploads__meta">
                    {formatSize(file.size)}
                    {" • "}
                    Uploaded by{" "}
                    {file.createdBy?.name ||
                      file.createdBy?.username ||
                      "Unknown"}
                  </small>

                </div>
              </div>

              {/* ACTIONS */}
              <div className="collab-file-uploads__actions">

                {!file.isBinary && (
                  <button
                    className="collab-file-uploads__action"
                    onClick={() => handleOpenFile(file)}
                  >
                    <Eye size={15} />
                    Open
                  </button>
                )}

                {file.isBinary && (
                  <button
                    className="collab-file-uploads__action"
                    onClick={() => handlePreview(file)}
                  >
                    <Eye size={15} />
                    Preview
                  </button>
                )}

                <button
                  className="collab-file-uploads__action"
                  onClick={() => handleDownload(file)}
                >
                  <Download size={15} />
                  Download
                </button>

                <button
                  className="collab-file-uploads__action collab-file-uploads__action--delete"
                  onClick={() => handleDelete(file._id)}
                >
                  <Trash2 size={15} />
                  Delete
                </button>

              </div>
            </div>
          ))}
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewFile && previewUrl && (
        <div
          className="collab-file-uploads__overlay"
          onClick={closePreview}
        >
          <div
            className="collab-file-uploads__modal"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="collab-file-uploads__preview-header">

              <strong className="collab-file-uploads__preview-title">
                {previewFile.fileName}
              </strong>

              <button
                className="collab-file-uploads__close"
                onClick={closePreview}
                aria-label="Close preview"
              >
                <X size={20} />
              </button>

            </div>

            {previewFile.mimeType?.startsWith("image/") ? (
              <img
                src={previewUrl}
                alt={previewFile.fileName}
                className="collab-file-uploads__image"
              />
            ) : previewFile.mimeType === "application/pdf" ? (
              <iframe
                src={previewUrl}
                title={previewFile.fileName}
                className="collab-file-uploads__pdf"
              />
            ) : (
              <div className="collab-file-uploads__unsupported">
                Preview is not available for this file type.
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
};

export default FileUploads;
