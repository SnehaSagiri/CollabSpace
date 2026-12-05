import { API_BASE_URL } from "../config/api";

import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./Dashboard.css";

const Dashboard = () => {
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [usersMap, setUsersMap] = useState({});
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");

  // FETCH PROJECTS
  const fetchProjects = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(`${API_BASE_URL}/api/projects`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Failed to fetch projects:", data);
        return;
      }

      // Collect all user IDs from projects
      const userIds = new Set();

      data.forEach((project) => {
        if (project.owner) {
          userIds.add(project.owner);
        }

        if (Array.isArray(project.members)) {
          project.members.forEach((member) => {
            userIds.add(member);
          });
        }
      });

      // Fetch user names
      if (userIds.size > 0) {
        const usersRes = await fetch(
          `${API_BASE_URL}/api/projects/users`,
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
            map[user._id] = user.name;
          });

          setUsersMap(map);
        }
      } else {
        setUsersMap({});
      }

      setProjects(data);
    } catch (error) {
      console.error("Error fetching projects:", error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  // FETCH PROJECTS ON PAGE LOAD
  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // PROJECT STATISTICS
  const totalProjects = projects.length;

  const ownedProjects = projects.filter(
    (project) => String(project.owner) === String(userId)
  ).length;

  const joinedProjects = projects.filter(
    (project) => String(project.owner) !== String(userId)
  ).length;

  const uniqueMembers = new Set();

  projects.forEach((project) => {
    if (project.owner) {
      uniqueMembers.add(String(project.owner));
    }

    if (Array.isArray(project.members)) {
      project.members.forEach((member) => {
        uniqueMembers.add(String(member));
      });
    }
  });

  const totalTeamMembers = uniqueMembers.size;

  // LOGOUT
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userId");

    navigate("/");
  };

  // LOADING
  if (loading) {
    return (
      <div className="dashboard-loading">
        Loading dashboard...
      </div>
    );
  }

  // DASHBOARD
  return (
    <div className="dashboard-page">

      {/* Background Video */}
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

          <a
            href="/dashboard"
            onClick={(e) => {
              e.preventDefault();
              navigate("/dashboard");
            }}
          >
            Dashboard
          </a>

          <a
            href="/projects"
            onClick={(e) => {
              e.preventDefault();
              navigate("/projects");
            }}
          >
            Projects
          </a>

          <a
            href="/about"
            onClick={(e) => {
              e.preventDefault();
              navigate("/about");
            }}
          >
            About
          </a>

          <a
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              navigate("/contact");
            }}
          >
            Contact
          </a>

        </div>

        <div className="user-section">

          <button
            className="profile-btn"
            onClick={() => navigate("/profile")}
          >
            👤 Profile
          </button>

          <button
            className="logout-btn"
            onClick={handleLogout}
          >
            Logout
          </button>

        </div>

      </nav>

      {/* DASHBOARD */}
      <section className="dashboard">

        <div className="dashboard-header">

          <h1>My Projects</h1>

          <button
            className="create-btn"
            onClick={() => navigate("/projects")}
          >
            <ion-icon name="add-circle-outline"></ion-icon>
            Create Project
          </button>

        </div>

        {/* STATS */}
        <div className="stats-container">

          <div className="stat-card">
            <h2>{totalProjects}</h2>
            <p>Total Projects</p>
          </div>

          <div className="stat-card">
            <h2>{ownedProjects}</h2>
            <p>Projects Owned</p>
          </div>

          <div className="stat-card">
            <h2>{joinedProjects}</h2>
            <p>Projects Joined</p>
          </div>

          <div className="stat-card">
            <h2>{totalTeamMembers}</h2>
            <p>Total Team Members</p>
          </div>

        </div>

        {/* PROJECTS */}
        <div className="projects-section">

          <h2>Your Workspace</h2>

          <div className="project-grid">

            {projects.length === 0 ? (
              <div className="empty-projects">
                <p>No projects yet.</p>

                <button
                  className="open-btn"
                  onClick={() => navigate("/projects")}
                >
                  Create Your First Project
                </button>
              </div>
            ) : (
              projects.map((project) => (

                <div
                  className="project-card"
                  key={project._id}
                >

                  <h3>{project.name}</h3>

                  <p>
                    {project.description ||
                      "No description available."}
                  </p>

                  <p>
                    <strong>Owner:</strong>{" "}
                    {usersMap[project.owner] || "Unknown"}
                  </p>

                  <p>
                    <strong>Members:</strong>{" "}
                    {Array.isArray(project.members)
                      ? project.members.length
                      : 0}
                  </p>

                  <button
                    className="open-btn"
                    onClick={() =>
                      navigate(`/projects/${project._id}`)
                    }
                  >
                    Open Project
                  </button>

                </div>

              ))
            )}

          </div>

        </div>

      </section>

    </div>
  );
};

export default Dashboard;
