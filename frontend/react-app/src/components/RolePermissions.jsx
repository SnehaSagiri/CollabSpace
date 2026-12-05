import { API_BASE_URL } from "../config/api";

import React, { useEffect, useState } from "react";

const API_URL = `${API_BASE_URL}/api/projects`;

const roleDescriptions = {
  Owner: "Full control over the project and its members.",
  Admin: "Can manage Editors and Viewers and contribute to the project.",
  Editor: "Can create and edit files, manage tasks, and use chat.",
  Viewer: "Read-only access to project content.",
};

const roleColors = {
  Owner: "#ff7a00",
  Admin: "#ff7a00",
  Editor: "#3498db",
  Viewer: "#888888",
};

const RolePermissions = ({
  projectId,
  token,
  currentUserId,
  onMembersUpdated,
}) => {
  const [members, setMembers] = useState([]);
  const [currentUserRole, setCurrentUserRole] = useState("");
  const [canManageRoles, setCanManageRoles] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatingMember, setUpdatingMember] = useState("");
  const [removingMember, setRemovingMember] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchRoles = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/${projectId}/roles`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch project roles");
      }

      setMembers(data.members || []);
      setCurrentUserRole(data.currentUserRole || "");
      setCanManageRoles(Boolean(data.canManageRoles));
    } catch (err) {
      console.error("Error fetching roles:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId && token) {
      fetchRoles();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, token]);

  const handleRoleChange = async (memberId, newRole) => {
    try {
      setUpdatingMember(memberId);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/${projectId}/members/${memberId}/role`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ role: newRole }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update role");
      }

      setMessage(data.message || "Role updated successfully.");
      await fetchRoles();

      if (onMembersUpdated) {
        await onMembersUpdated();
      }
    } catch (err) {
      console.error("Error updating role:", err);
      setError(err.message);
      await fetchRoles();
    } finally {
      setUpdatingMember("");
    }
  };

  const handleRemoveMember = async (member) => {
    const confirmed = window.confirm(
      `Are you sure you want to remove ${member.name} from this project?`
    );

    if (!confirmed) return;

    try {
      setRemovingMember(member._id);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/${projectId}/members/${member._id}`,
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

      setMessage(data.message || "Member removed successfully.");
      await fetchRoles();

      if (onMembersUpdated) {
        await onMembersUpdated();
      }
    } catch (err) {
      console.error("Error removing member:", err);
      setError(err.message);
    } finally {
      setRemovingMember("");
    }
  };

  if (loading) {
    return <p style={{ color: "#aaa" }}>Loading roles...</p>;
  }

  if (error && members.length === 0) {
    return <p style={{ color: "#ff6b6b" }}>{error}</p>;
  }

  const canRemoveMember = (member) => {
    if (!canManageRoles || member.isOwner) return false;

    if (currentUserRole === "Owner") return true;

    return currentUserRole === "Admin" && member.role !== "Admin";
  };

  const canChangeRole = (member) => {
    if (!canManageRoles || member.isOwner) return false;

    if (currentUserRole === "Owner") return true;

    return currentUserRole === "Admin" && member.role !== "Admin";
  };

  return (
    <div
      style={{
        background: "#0b0b0b",
        color: "#fff",
        padding: "20px",
        borderRadius: "12px",
        border: "1px solid #333",
      }}
    >
      <h2 style={{ color: "#ff7a00", marginBottom: "8px" }}>
        Roles & Permissions
      </h2>

      <p style={{ color: "#999", marginBottom: "20px" }}>
        Manage project access and member responsibilities.
      </p>

      {message && (
        <p style={{ color: "#65c98b", marginBottom: "12px" }}>
          {message}
        </p>
      )}

      {error && (
        <p style={{ color: "#ff6b6b", marginBottom: "12px" }}>
          {error}
        </p>
      )}

      <p style={{ color: "#aaa", marginBottom: "18px" }}>
        Your role: <strong style={{ color: roleColors[currentUserRole] }}>
          {currentUserRole}
        </strong>
      </p>

      <h3 style={{ marginBottom: "14px" }}>Project Members</h3>

      {members.length === 0 ? (
        <p style={{ color: "#aaa" }}>No members found.</p>
      ) : (
        members.map((member) => (
          <div
            key={member._id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              padding: "16px",
              marginBottom: "12px",
              background: "#151515",
              border: "1px solid #333",
              borderRadius: "10px",
            }}
          >
            <div>
              <strong>{member.name}</strong>
              {member.isOwner && (
                <span style={{ color: "#ff7a00" }}> (Project Owner)</span>
              )}
              <p style={{ color: "#888", fontSize: "13px", margin: "5px 0" }}>
                {member.email}
              </p>
              <span
                style={{
                  color: roleColors[member.role] || "#fff",
                  fontSize: "13px",
                  fontWeight: "bold",
                }}
              >
                {member.role}
              </span>
              <p style={{ color: "#999", fontSize: "12px", marginTop: "5px" }}>
                {roleDescriptions[member.role]}
              </p>
            </div>

            {!member.isOwner && canManageRoles && (
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {canChangeRole(member) && (
                  <select
                    value={member.role}
                    disabled={updatingMember === member._id}
                    onChange={(e) =>
                      handleRoleChange(member._id, e.target.value)
                    }
                    style={{
                      padding: "9px",
                      background: "#222",
                      color: "#fff",
                      border: "1px solid #444",
                      borderRadius: "6px",
                    }}
                  >
                    {currentUserRole === "Owner" && (
                      <option value="Admin">Admin</option>
                    )}
                    <option value="Editor">Editor</option>
                    <option value="Viewer">Viewer</option>
                  </select>
                )}

                {canRemoveMember(member) && (
                  <button
                    disabled={removingMember === member._id}
                    onClick={() => handleRemoveMember(member)}
                    style={{
                      padding: "9px 12px",
                      background: "#8b2525",
                      color: "#fff",
                      border: "none",
                      borderRadius: "6px",
                      cursor: "pointer",
                    }}
                  >
                    {removingMember === member._id ? "Removing..." : "Remove"}
                  </button>
                )}
              </div>
            )}
          </div>
        ))
      )}

      <div style={{ marginTop: "24px" }}>
        <h3 style={{ marginBottom: "12px" }}>Role Permissions</h3>

        {Object.entries(roleDescriptions).map(([role, description]) => (
          <div
            key={role}
            style={{
              padding: "14px",
              marginBottom: "10px",
              background: "#151515",
              border: "1px solid #333",
              borderRadius: "8px",
            }}
          >
            <strong style={{ color: roleColors[role] }}>{role}</strong>
            <p style={{ color: "#aaa", marginTop: "6px", fontSize: "13px" }}>
              {description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default RolePermissions;
