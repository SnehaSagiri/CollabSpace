import { API_BASE_URL } from "../config/api";

import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  RotateCcw,
  Download,
  CircleCheck,
  CircleDot,
  UserRound,
  Code2,
  ListTodo,
  MessageCircle,
  FolderUp,
  Activity,
  ShieldCheck,
  UserMinus,
} from "lucide-react";
import "./ProjectDetailPage.css";

import TaskBoard from "../components/TaskBoard";
import ProjectChat from "../components/ProjectChat";
import FileUploads from "../components/FileUploads";
import ActivityLog from "../components/ActivityLog";
import RolePermissions from "../components/RolePermissions";

import FileExplorer from "../components/FileExplorer";
import CodeEditor from "../components/CodeEditor";

const API_URL = `${API_BASE_URL}/api/projects`;

const ProjectDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const token = localStorage.getItem("token");
  const currentUserId = localStorage.getItem("userId");

  const [project, setProject] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [teamMembers, setTeamMembers] = useState([]);
  const [activeTab, setActiveTab] = useState("code");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // FETCH PROJECT
  useEffect(() => {
    const fetchProject = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(API_URL, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to fetch projects");
        }

        const currentProject = data.find(
          (item) => item._id === id
        );

        if (!currentProject) {
          throw new Error("Project not found");
        }

        setProject(currentProject);

        // FETCH TEAM MEMBERS
        const usersResponse = await fetch(`${API_URL}/users`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            userIds: currentProject.members,
          }),
        });

        const usersData = await usersResponse.json();

        if (usersResponse.ok) {
          setTeamMembers(usersData);
        }
      } catch (err) {
        console.error("Error loading project:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (token && id) {
      fetchProject();
    }
  }, [id, token]);

  // FILE SAVED
  const handleFileSaved = (updatedFile) => {
    setSelectedFile(updatedFile);
  };

  // COMPLETE PROJECT
  const handleCompleteProject = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to mark this project as completed?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API_URL}/${id}/complete`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to complete project");
      }

      setProject((prevProject) => ({
        ...prevProject,
        status: "completed",
      }));

      alert("Project marked as completed successfully.");
    } catch (err) {
      console.error("Error completing project:", err);
      alert(err.message);
    }
  };

  // REOPEN PROJECT
  const handleReopenProject = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to move this project back to in-progress?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API_URL}/${id}/reopen`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to reopen project");
      }

      setProject((prevProject) => ({
        ...prevProject,
        status: "in-progress",
      }));

      alert("Project moved back to in-progress.");
    } catch (err) {
      console.error("Error reopening project:", err);
      alert(err.message);
    }
  };

  // DOWNLOAD PROJECT
  const handleDownloadProject = async () => {
    try {
      const response = await fetch(`${API_URL}/${id}/download`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Failed to download project");
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = downloadUrl;

      link.download = `${
        project.name
          .replace(/[^a-z0-9-_ ]/gi, "")
          .trim()
          .replace(/\s+/g, "_") || "project"
      }.zip`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("Error downloading project:", err);
      alert(err.message);
    }
  };

  // REMOVE MEMBER
  const handleRemoveMember = async (memberId) => {
    const confirmed = window.confirm(
      "Are you sure you want to remove this member?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API_URL}/${id}/members/${memberId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to remove member");
      }

      setTeamMembers((prevMembers) =>
        prevMembers.filter((member) => member._id !== memberId)
      );
    } catch (err) {
      console.error("Error removing member:", err);
      alert(err.message);
    }
  };

  // LOADING
  if (loading) {
    return (
      <div className="project-loading">
        Loading project...
      </div>
    );
  }

  // ERROR
  if (error) {
    return (
      <div className="project-error">
        <h2>Unable to load project</h2>
        <p>{error}</p>

        <button onClick={() => navigate("/projects")}>
          Back to Projects
        </button>
      </div>
    );
  }

  if (!project) {
    return null;
  }

  // MAIN PAGE
  return (
    <div className="project-page">

      {/* BACKGROUND VIDEO */}
      <video
        className="project-background-video"
        autoPlay
        muted
        loop
        playsInline
      >
        <source
          src="/images/about bg.mp4"
          type="video/mp4"
        />
      </video>

      {/* VIDEO OVERLAY */}
      <div className="project-video-overlay"></div>

      {/* ALL PROJECT CONTENT */}
      <div className="project-page-content">

        {/* PROJECT HEADER */}
        <div className="project-header">
          <div>
            <button
  className="back-button"
  onClick={() => navigate("/projects")}
>
  <ArrowLeft size={17} />
  Projects
</button>

            <h1>{project.name}</h1>

            <p>
              {project.description || "No description"}
            </p>

{/* PROJECT STATUS / DOWNLOAD */}
<div className="project-completion-section">
  <div className="project-status">
    <strong>Status:</strong>{" "}

    {project.status === "completed" ? (
      <span className="status-completed">
        <CircleCheck size={16} />
        Completed
      </span>
    ) : (
      <span className="status-in-progress">
        <CircleDot size={16} />
        In Progress
      </span>
    )}
  </div>

  {/* HOST ONLY: MARK COMPLETED */}
  {currentUserId === project.owner &&
    project.status !== "completed" && (
      <button
        className="complete-project-button"
        onClick={handleCompleteProject}
      >
        <Check size={16} />
        Mark as Completed
      </button>
    )}

  {/* HOST ONLY: REOPEN PROJECT */}
  {currentUserId === project.owner &&
    project.status === "completed" && (
      <button
        className="reopen-project-button"
        onClick={handleReopenProject}
      >
        <RotateCcw size={16} />
        Mark as In Progress
      </button>
    )}

  {/* DOWNLOAD AFTER COMPLETION */}
  {project.status === "completed" && (
    <button
      className="download-project-button"
      onClick={handleDownloadProject}
    >
      <Download size={16} />
      Download Project ZIP
    </button>
  )}
</div>


            {/* TEAM MEMBERS */}
            <div className="team-members">
              <strong>Team Members:</strong>

              {teamMembers.length > 0 ? (
                <div className="team-member-list">
                  {teamMembers.map((member) => (
                    <div
                      key={member._id}
                      className="team-member"
                    >
                      <span className="team-member-name">
  <UserRound size={16} />
  {member.name}
  {member._id === project.owner && " (Host)"}
</span>

                      {currentUserId === project.owner &&
                        member._id !== project.owner && (
                          <button
  className="remove-member-button"
  onClick={() => handleRemoveMember(member._id)}
>
  <UserMinus size={15} />
  Remove
</button>
                        )}
                    </div>
                  ))}
                </div>
              ) : (
                <span>No team members</span>
              )}
            </div>
          </div>
        </div>

        {/* TABS */}
        {/* TABS */}
<div className="project-tabs">
  <button
    className={activeTab === "code" ? "active" : ""}
    onClick={() => setActiveTab("code")}
  >
    <Code2 size={17} />
    Code
  </button>

  <button
    className={activeTab === "tasks" ? "active" : ""}
    onClick={() => setActiveTab("tasks")}
  >
    <ListTodo size={17} />
    Tasks
  </button>

  <button
    className={activeTab === "chat" ? "active" : ""}
    onClick={() => setActiveTab("chat")}
  >
    <MessageCircle size={17} />
    Chat
  </button>

  <button
    className={activeTab === "files" ? "active" : ""}
    onClick={() => setActiveTab("files")}
  >
    <FolderUp size={17} />
    Uploads
  </button>

  <button
    className={activeTab === "activity" ? "active" : ""}
    onClick={() => setActiveTab("activity")}
  >
    <Activity size={17} />
    Activity
  </button>

  <button
    className={activeTab === "roles" ? "active" : ""}
    onClick={() => setActiveTab("roles")}
  >
    <ShieldCheck size={17} />
    Roles
  </button>
</div>

        {/* CODE WORKSPACE */}
        {activeTab === "code" && (
          <div className="code-workspace">
            <FileExplorer
              projectId={id}
              token={token}
              selectedFile={selectedFile}
              onFileSelect={setSelectedFile}
            />

            <CodeEditor
              file={selectedFile}
              token={token}
              projectId={id}
              onFileSaved={handleFileSaved}
            />
          </div>
        )}

        {/* TASKS */}
        {activeTab === "tasks" && (
          <div className="project-tab-content">
            <TaskBoard
              projectId={id}
              token={token}
              teamMembers={teamMembers}
            />
          </div>
        )}

        {/* CHAT */}
        {activeTab === "chat" && (
          <div className="project-tab-content">
            <ProjectChat
              projectId={id}
              token={token}
              teamMembers={teamMembers}
            />
          </div>
        )}

        {/* FILE UPLOADS */}
        {activeTab === "files" && (
          <div className="project-tab-content">
            <FileUploads
  projectId={id}
  token={token}
  onOpenFile={(file) => {
    setSelectedFile(file);
    setActiveTab("code");
  }}
/>
          </div>
        )}

        {/* ACTIVITY */}
        {activeTab === "activity" && (
          <div className="project-tab-content">
            <ActivityLog
              projectId={id}
              token={token}
              key={activeTab}
            />
          </div>
        )}

        {/* ROLES */}
        {activeTab === "roles" && (
          <div className="project-tab-content">
            <RolePermissions
              projectId={id}
              token={token}
              currentUserId={currentUserId}
            />
          </div>
        )}

      </div>
    </div>
  );
};

export default ProjectDetailPage;
