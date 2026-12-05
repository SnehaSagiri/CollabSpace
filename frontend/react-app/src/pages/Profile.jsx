import { API_BASE_URL } from "../config/api";

import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Profile.css";

const API_URL = `${API_BASE_URL}/api/auth`;
const PROJECTS_URL = `${API_BASE_URL}/api/projects`;

const avatarFiles = {
  "cool-cat": "Heartbroken.png",
  "sleepy-frog": "Chill.png",
  "sly-fox": "Lovebug.png",
  "panda-pal": "Mr. Cool.png",
  "tiny-ghost": "Sunny.png",
  "magic-mushroom": "Big Grin.png",
  "robot-buddy": "Brainy.png",
  strawberry: "Starstruck.png",
  penguin: "Smarty.png",
  raccoon: "Masked.png",
  saturn: "Happy Soul.png",
  cloud: "Sad Ninja.png",
  avocado: "Grumpy.png",
  dumpling: "Sweetheart.png",
  "little-monster": "Sad Star.png",
  sunflower: "Sleepyhead.png",
  cactus: "Blue Boss.png",
  rocket: "Dreamy.png",
  alien: "Shy Guy.png",
  wizard: "Winkster.png",
  matcha: "Sleepy Soul.png",
  dragon: "Teary Eyes.png",
  "game-controller": "Moody.png",
  "pixel-heart": "Worried.png"
};

function Profile() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [editError, setEditError] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    username: "",
    email: "",
    avatar: "cool-cat"
  });

  useEffect(() => {
    const fetchProfileData = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          navigate("/");
          return;
        }

        const headers = {
          Authorization: `Bearer ${token}`
        };

        const [profileResponse, projectsResponse] = await Promise.all([
          fetch(`${API_URL}/profile`, { headers }),
          fetch(PROJECTS_URL, { headers })
        ]);

        const profileData = await profileResponse.json();
        const projectsData = await projectsResponse.json();

        if (!profileResponse.ok) {
          throw new Error(
            profileData.message || "Unable to load profile"
          );
        }

        if (!projectsResponse.ok) {
          throw new Error(
            projectsData.message || "Unable to load projects"
          );
        }

        setUser(profileData.user);
        setProjects(Array.isArray(projectsData) ? projectsData : []);

        setFormData({
          name: profileData.user.name || "",
          username: profileData.user.username || "",
          email: profileData.user.email || "",
          avatar: profileData.user.avatar || "cool-cat"
        });
      } catch (err) {
        console.error("Profile error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProfileData();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userId");
    navigate("/");
    window.location.reload();
  };

  const handleEdit = () => {
    setFormData({
      name: user.name || "",
      username: user.username || "",
      email: user.email || "",
      avatar: user.avatar || "cool-cat"
    });

    setEditError("");
    setSuccess("");
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditError("");
    setFormData({
      name: user.name || "",
      username: user.username || "",
      email: user.email || "",
      avatar: user.avatar || "cool-cat"
    });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();

    setEditError("");
    setSuccess("");

    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/");
      return;
    }

    if (!formData.name.trim()) {
      setEditError("Full name is required.");
      return;
    }

    if (!/^[a-z0-9_]{3,20}$/i.test(formData.username.trim())) {
      setEditError(
        "Username must be 3-20 characters using letters, numbers or underscores."
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setEditError("Please enter a valid email address.");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch(`${API_URL}/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: formData.name,
          username: formData.username,
          email: formData.email,
          avatar: formData.avatar
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update profile.");
      }

      setUser(data.user);

      setFormData({
        name: data.user.name,
        username: data.user.username,
        email: data.user.email,
        avatar: data.user.avatar
      });

      setIsEditing(false);
      setSuccess("Profile updated successfully!");
    } catch (err) {
      console.error("Update profile error:", err);
      setEditError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="profile-loading">Loading profile...</div>;
  }

  if (error) {
    return (
      <div className="profile-error">
        <p>{error}</p>
        <button onClick={() => navigate("/dashboard")}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  if (!user) return null;

  const avatarFile = avatarFiles[user.avatar] || "Heartbroken.png";

  const memberSince = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
      })
    : "Not available";

  return (
    <div className="profile-page">
      <nav className="profile-navbar">
        <div
  className="profile-logo"
  onClick={() => navigate("/dashboard")}
>
  <img
    src="/images/collabspace-logo.png"
    alt="CollabSpace Logo"
  />
</div>

        <div className="profile-nav-actions">
          <button onClick={() => navigate("/dashboard")}>
            Dashboard
          </button>

          <button onClick={() => navigate("/projects")}>
            Projects
          </button>

          <button className="profile-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </nav>

      <main className="profile-container">
        <div className="profile-heading">
          <h1>My Profile</h1>
          <p>Manage and view your CollabSpace account information.</p>
        </div>

        {success && (
          <div className="profile-success-message">
            {success}
          </div>
        )}

        <section className="profile-card">
          <div className="profile-card-heading">
            <h2>Personal Information</h2>

            {!isEditing && (
              <button
                className="profile-edit-btn"
                onClick={handleEdit}
              >
                ✎ Edit Profile
              </button>
            )}
          </div>

          {isEditing ? (
            <form className="profile-edit-form" onSubmit={handleSave}>
              <div className="profile-avatar-section">
                <img
                  src={`/avatars/${encodeURIComponent(
                    avatarFiles[formData.avatar] || "Heartbroken.png"
                  )}`}
                  alt="Selected avatar"
                  className="profile-avatar"
                />

                <h2>Choose Your Avatar</h2>
              </div>

              <div className="avatar-picker">
                {Object.entries(avatarFiles).map(([avatarId, file]) => (
                  <button
                    type="button"
                    key={avatarId}
                    className={`avatar-option ${
                      formData.avatar === avatarId ? "selected" : ""
                    }`}
                    onClick={() =>
                      setFormData((previous) => ({
                        ...previous,
                        avatar: avatarId
                      }))
                    }
                    title={avatarId}
                  >
                    <img
                      src={`/avatars/${encodeURIComponent(file)}`}
                      alt={avatarId}
                    />
                  </button>
                ))}
              </div>

              <div className="profile-edit-fields">
                <label>
                  Full Name
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                  />
                </label>

                <label>
                  Username
                  <input
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleInputChange}
                    minLength={3}
                    maxLength={20}
                    required
                  />
                </label>

                <label>
                  Email Address
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                  />
                </label>
              </div>

              {editError && (
                <p className="profile-edit-error">{editError}</p>
              )}

              <div className="profile-edit-actions">
                <button
                  type="submit"
                  className="profile-save-btn"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>

                <button
                  type="button"
                  className="profile-cancel-btn"
                  onClick={handleCancel}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="profile-avatar-section">
                <img
                  src={
                    user.profilePicture ||
                    `/avatars/${encodeURIComponent(avatarFile)}`
                  }
                  alt="Profile avatar"
                  className="profile-avatar"
                  onError={(e) => {
                    e.currentTarget.src = "/avatars/Heartbroken.png";
                  }}
                />

                <h2>{user.name}</h2>
                <p className="profile-username">@{user.username}</p>
              </div>

              <div className="profile-divider"></div>

              <div className="profile-details">
                <div className="profile-detail-item">
                  <span>Full Name</span>
                  <strong>{user.name}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Username</span>
                  <strong>@{user.username}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Email Address</span>
                  <strong>{user.email}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Member Since</span>
                  <strong>{memberSince}</strong>
                </div>

                <div className="profile-detail-item">
                  <span>Account ID</span>
                  <strong>{user._id}</strong>
                </div>
              </div>
            </>
          )}
        </section>

        <section className="my-projects-section">
          <div className="my-projects-heading">
            <div>
              <h2>My Projects</h2>
              <p>Projects you've created or joined.</p>
            </div>

            <span className="project-count">
              {projects.length} {projects.length === 1 ? "Project" : "Projects"}
            </span>
          </div>

          {projects.length === 0 ? (
            <div className="no-projects">
              <h3>No projects yet</h3>
              <p>Create a project or join an existing one to see it here.</p>

              <button onClick={() => navigate("/projects")}>
                Explore Projects
              </button>
            </div>
          ) : (
            <div className="profile-project-grid">
              {projects.map((project) => (
                <div
                  className="profile-project-card"
                  key={project._id}
                  onClick={() => navigate(`/projects/${project._id}`)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      navigate(`/projects/${project._id}`);
                    }
                  }}
                >
                  <div className="profile-project-top">
                    <h3>{project.name}</h3>

                    <span className="project-role">
                      {project.currentUserRole || "Member"}
                    </span>
                  </div>

                  <p className="profile-project-description">
                    {project.description || "No description provided."}
                  </p>

                  <div className="profile-project-footer">
                    <span>
                      Owner: {project.ownerName || "Unknown"}
                    </span>

                    <span>
                      {project.status || "In progress"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <button
          className="profile-back-btn"
          onClick={() => navigate("/dashboard")}
        >
          Back to Dashboard
        </button>
      </main>
    </div>
  );
}

export default Profile;
