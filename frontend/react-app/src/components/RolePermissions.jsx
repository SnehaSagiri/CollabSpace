
import React from "react";

const RolePermissions = ({ roles = null }) => {
  const defaultRoles = {
    Admin: {
      description: "Full project management access",
      permissions: [
        "Manage project settings",
        "Add or remove members",
        "Create and manage tasks",
        "Upload and edit files",
        "Access project chat",
      ],
      users: ["Sneha"],
    },

    Editor: {
      description: "Can contribute and manage project content",
      permissions: [
        "Edit project files",
        "Create and update tasks",
        "Upload documents",
        "Access project chat",
      ],
      users: ["Pavani"],
    },

    Viewer: {
      description: "Read-only project access",
      permissions: [
        "View project details",
        "View tasks",
        "View uploaded files",
      ],
      users: ["No members assigned"],
    },
  };

  const roleData = roles || defaultRoles;

  const roleColors = {
    Admin: "#ff7a00",
    Editor: "#3498db",
    Viewer: "#888888",
  };

  return (
    <div style={{
      background: "#0b0b0b",
      color: "#fff",
      padding: "20px",
      borderRadius: "12px",
      border: "1px solid #333"
    }}>
      <h2 style={{
        color: "#ff7a00",
        marginBottom: "8px"
      }}>
        Roles & Permissions
      </h2>

      <p style={{
        color: "#999",
        marginBottom: "20px"
      }}>
        Manage project access and member responsibilities.
      </p>

      {Object.entries(roleData).map(([role, details]) => (
        <div
          key={role}
          style={{
            padding: "18px",
            marginBottom: "16px",
            background: "#151515",
            border: "1px solid #333",
            borderRadius: "10px"
          }}
        >
          <h3 style={{
            color: roleColors[role] || "#ff9a42",
            marginBottom: "6px"
          }}>
            {role}
          </h3>

          <p style={{
            color: "#aaa",
            fontSize: "13px"
          }}>
            {details.description}
          </p>

          <h4 style={{ marginTop: "16px" }}>
            Members
          </h4>

          <p style={{ color: "#ddd" }}>
            {details.users.join(", ")}
          </p>

          <h4 style={{ marginTop: "16px" }}>
            Permissions
          </h4>

          <ul style={{
            paddingLeft: "20px",
            color: "#bbb",
            lineHeight: "2"
          }}>
            {details.permissions.map((permission, index) => (
              <li key={index}>{permission}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
};

export default RolePermissions;
