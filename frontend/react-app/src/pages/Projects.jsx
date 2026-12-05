import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./Projects.css";

const Projects = ({ token, userId }) => {
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [usersMap, setUsersMap] = useState({});

const [searchUsername, setSearchUsername] = useState({});
const [searchResults, setSearchResults] = useState({});
const [selectedMembers, setSelectedMembers] = useState({});
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState("");

  // ---------------- FETCH PROJECTS ----------------

  const fetchProjects = useCallback(async () => {
    if (!token || !userId) return;

    try {
      setLoading(true);

      const res = await fetch(
        "http://localhost:5000/api/projects",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("userId");
        navigate("/");
        return;
      }

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Failed to fetch projects"
        );
      }

      setProjects(data);

      // Build user ID list
      const userIds = new Set();

      data.forEach((project) => {
        if (project.owner) {
          userIds.add(String(project.owner));
        }

        if (Array.isArray(project.members)) {
          project.members.forEach((member) => {
            userIds.add(String(member));
          });
        }
      });

      // Fetch names for project users
      if (userIds.size > 0) {
        const usersRes = await fetch(
          "http://localhost:5000/api/projects/users",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              userIds: Array.from(userIds),
            }),
          }
        );

        const usersData = await usersRes.json();

        if (usersRes.ok) {
          const map = {};

          usersData.forEach((user) => {
            map[String(user._id)] = user.name;
          });

          setUsersMap(map);
        }
      }
    } catch (err) {
      console.error("Error fetching projects:", err);
      alert(err.message || "Failed to fetch projects");
    } finally {
      setLoading(false);
    }
  }, [token, userId, navigate]);

  // ---------------- FETCH ALL USERS ----------------


  useEffect(() => {
  fetchProjects();
}, [fetchProjects]);

  // ---------------- CREATE PROJECT ----------------

  const handleCreateProject = async () => {
    const name = prompt("Project Name?");

    if (!name) return;

    const description =
      prompt("Project Description?") || "";

    try {
      const res = await fetch(
        "http://localhost:5000/api/projects",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name,
            description,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Failed to create project"
        );
      }

      alert("Project created successfully!");

      fetchProjects();
    } catch (err) {
      console.error(err);
      alert(err.message || "Failed to create project");
    }
  };

  // ---------------- JOIN PROJECT ----------------

  const handleJoinByCode = async () => {
    if (!joinCode.trim()) {
      alert("Enter invite code");
      return;
    }

    try {
      const res = await fetch(
        "http://localhost:5000/api/projects/join",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            inviteCode: joinCode.trim(),
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Failed to join project"
        );
      }

      alert("Joined project successfully!");

      setJoinCode("");

      fetchProjects();
    } catch (err) {
      console.error(err);
      alert(err.message || "Failed to join project");
    }
  };


  // ---------------- SEARCH USERS BY USERNAME ----------------

  const handleSearchUsers = async (projectId) => {
    const username = (searchUsername[projectId] || "")
      .trim()
      .toLowerCase();

    if (!username) {
      alert("Enter a username to search");
      return;
    }

    if (username.length < 3) {
      alert("Enter at least 3 characters");
      return;
    }

    try {
      const res = await fetch(
        `http://localhost:5000/api/projects/${projectId}/users/search?username=${encodeURIComponent(username)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "User search failed");
      }

      setSearchResults((previous) => ({
        ...previous,
        [projectId]: data,
      }));

      setSelectedMembers((previous) => ({
        ...previous,
        [projectId]: "",
      }));

      if (data.length === 0) {
        alert("No matching users found");
      }

    } catch (err) {
      console.error("Username search error:", err);
      alert(err.message || "Unable to search users");
    }
  };



  // ---------------- ADD MEMBER ----------------

  const handleAddMember = async (
    projectId,
    memberId
  ) => {
    if (!memberId) {
      alert("Select a user first");
      return;
    }

    try {
      const res = await fetch(
        `http://localhost:5000/api/projects/${projectId}/add-member`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            memberId,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Failed to add member"
        );
      }

      const selectedUser = (searchResults[projectId] || []).find(
  (user) => String(user._id) === String(memberId)
);

alert(
  `Member "${selectedUser?.name || "User"}" added successfully!`
);

      setSelectedMembers((previous) => ({
        ...previous,
        [projectId]: "",
      }));

      fetchProjects();
    } catch (err) {
      console.error(err);
      alert(err.message || "Failed to add member");
    }
  };

  // ---------------- DELETE PROJECT ----------------

  const handleDelete = async (projectId) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this project?"
      )
    ) {
      return;
    }

    try {
      const res = await fetch(
        `http://localhost:5000/api/projects/${projectId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Failed to delete project"
        );
      }

      alert("Project deleted successfully!");

      fetchProjects();
    } catch (err) {
      console.error(err);
      alert(err.message || "Failed to delete project");
    }
  };

  // ---------------- REGENERATE INVITE CODE ----------------

  const handleRegenerateCode = async (projectId) => {
    try {
      const res = await fetch(
        `http://localhost:5000/api/projects/${projectId}/regenerate-code`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Failed to regenerate code"
        );
      }

      alert(
        `New Invite Code: ${data.inviteCode}`
      );

      fetchProjects();
    } catch (err) {
      console.error(err);
      alert(
        err.message || "Failed to regenerate code"
      );
    }
  };

  // ---------------- LOADING ----------------

  if (loading) {
    return (
      <div className="projects-loading">
        Loading projects...
      </div>
    );
  }

  // ---------------- RENDER ----------------

  return (
    <div className="projects-page">

      {/* Background */}
      <video
        autoPlay
        muted
        loop
        playsInline
        className="background-video"
      >
        <source
          src="/images/video webpage2.mp4"
          type="video/mp4"
        />
      </video>

      <div className="overlay"></div>

      {/* NAVBAR */}

      <nav className="navbar">

        <div className="logo-section">
          <img
            src="/images/collabspace-logo.png"
            alt="CollabSpace Logo"
          />
        </div>

        <div className="nav-links">

          <button
            onClick={() => navigate("/dashboard")}
          >
            Dashboard
          </button>

          <button className="active">
            Projects
          </button>

        </div>

        <div className="user-section">


  <button
    className="logout-btn"
    onClick={() => {
      localStorage.removeItem("token");
      localStorage.removeItem("userId");
      localStorage.removeItem("avatar");
      navigate("/");
    }}
  >
    Logout
  </button>

</div>
      </nav>

      {/* MAIN CONTENT */}

      <main className="projects-container">

        {/* HEADER */}

        <div className="projects-header">

          <div>
            <h1>Projects</h1>

            <p>
              Create, manage and collaborate
              on your projects.
            </p>
          </div>

          <button
            className="create-project-btn"
            onClick={handleCreateProject}
          >
            <ion-icon name="add-circle-outline"></ion-icon>
            Create Project
          </button>

        </div>

        {/* JOIN PROJECT */}

        <div className="join-section">

          <h2>Join a Project</h2>

          <div className="join-form">

            <input
              type="text"
              placeholder="Enter invite code"
              value={joinCode}
              onChange={(e) =>
                setJoinCode(e.target.value)
              }
            />

            <button
              onClick={handleJoinByCode}
            >
              Join Project
            </button>

          </div>

        </div>

        {/* PROJECT LIST */}

        <div className="projects-section">

          <h2>Your Projects</h2>

          {projects.length === 0 ? (

            <div className="empty-projects">

              <h3>No projects found.</h3>

              <p>
                Create a project or join one
                using an invite code.
              </p>

              <button
                onClick={handleCreateProject}
                className="create-project-btn"
              >
                + Create Project
              </button>

            </div>

          ) : (

            <div className="project-grid">

              {projects.map((project) => {

                const isOwner =
                  String(project.owner) ===
                  String(userId);



                return (

                  <div
                    className="project-card"
                    key={project._id}
                  >

                    <div className="project-card-header">

                      <h3>
                        {project.name}
                      </h3>

                      {isOwner && (
                        <span className="owner-badge">
                          Owner
                        </span>
                      )}

                    </div>

                    <p className="description">
                      {project.description ||
                        "No description"}
                    </p>

                    <div className="project-info">

                      <p>
                        <strong>
                          Owner:
                        </strong>{" "}
                        {isOwner
                          ? "You"
                          : usersMap[
                              String(project.owner)
                            ] || "Unknown"}
                      </p>

                      <p>
                        <strong>
                          Members:
                        </strong>{" "}
                        {project.members
                          ? project.members.length
                          : 0}
                      </p>

                    </div>

                    {/* INVITE CODE */}

                    {isOwner && (
                      <div className="invite-box">

                        <p>
                          <strong>
                            Invite Code:
                          </strong>
                        </p>

                        <code>
                          {project.inviteCode}
                        </code>

                        <button
                          onClick={() =>
                            handleRegenerateCode(
                              project._id
                            )
                          }
                        >
                          Regenerate
                        </button>

                      </div>
                    )}

                    {/* ACTIONS */}

                    <div className="project-actions">

                      <button
                        className="open-project-btn"
                        onClick={() =>
                          navigate(
                            `/projects/${project._id}`
                          )
                        }
                      >
                        Open Project
                      </button>

                      {isOwner && (
                        <button
                          className="delete-project-btn"
                          onClick={() =>
                            handleDelete(
                              project._id
                            )
                          }
                        >
                          Delete
                        </button>
                      )}

                    </div>

                    {/* ADD MEMBER */}


{isOwner && (
  <div className="add-member-section">

    <input
      type="text"
      placeholder="Enter username (e.g. sneha123)"
      value={searchUsername[project._id] || ""}
      onChange={(e) => {
        const value = e.target.value
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, "");

        setSearchUsername((previous) => ({
          ...previous,
          [project._id]: value,
        }));

        setSearchResults((previous) => ({
          ...previous,
          [project._id]: [],
        }));

        setSelectedMembers((previous) => ({
          ...previous,
          [project._id]: "",
        }));
      }}
      minLength={3}
      maxLength={20}
    />

    <button
      onClick={() => handleSearchUsers(project._id)}
    >
      Search
    </button>

    {searchResults[project._id]?.length > 0 && (
      <select
        value={selectedMembers[project._id] || ""}
        onChange={(e) =>
          setSelectedMembers((previous) => ({
            ...previous,
            [project._id]: e.target.value,
          }))
        }
      >
        <option value="">Select a user</option>

        {searchResults[project._id].map((user) => (
          <option key={user._id} value={user._id}>
            {user.name} (@{user.username})
          </option>
        ))}
      </select>
    )}

    <button
      disabled={!selectedMembers[project._id]}
      onClick={() =>
        handleAddMember(
          project._id,
          selectedMembers[project._id]
        )
      }
    >
      Add Member
    </button>

  </div>
)}


                  </div>

                );
              })}

            </div>

          )}

        </div>

      </main>

    </div>
  );
};

export default Projects;