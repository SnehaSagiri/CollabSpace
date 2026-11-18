
import React from "react";

const ActivityLog = ({ activities = [] }) => {
  const defaultActivities = [
    {
      user: "Sneha",
      action: "created the project",
      target: "p1",
      icon: "🚀",
      time: "Just now",
    },
    {
      user: "Pavani",
      action: "joined the project",
      target: "",
      icon: "👤",
      time: "10 minutes ago",
    },
    {
      user: "Sneha",
      action: "completed task",
      target: "Setup project repo",
      icon: "✅",
      time: "25 minutes ago",
    },
    {
      user: "Pavani",
      action: "commented on",
      target: "Task 2",
      icon: "💬",
      time: "1 hour ago",
    },
    {
      user: "Sneha",
      action: "uploaded a file",
      target: "design_mockup.png",
      icon: "📁",
      time: "2 hours ago",
    },
    {
      user: "Sneha",
      action: "updated project description",
      target: "",
      icon: "✏️",
      time: "Yesterday",
    },
  ];

  const activityList =
    activities.length > 0 ? activities : defaultActivities;

  return (
    <div style={{
      background: "#0b0b0b",
      color: "#fff",
      padding: "20px",
      borderRadius: "12px",
      border: "1px solid #333"
    }}>
      <h2 style={{ color: "#ff7a00", marginBottom: "20px" }}>
        Recent Activity
      </h2>

      {activityList.length === 0 ? (
        <p style={{ color: "#999" }}>
          No activities yet.
        </p>
      ) : (
        <div>
          {activityList.map((activity, index) => (
            <div
              key={activity._id || index}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "14px 8px",
                borderBottom: "1px solid #292929"
              }}
            >
              <span style={{ fontSize: "20px" }}>
                {activity.icon}
              </span>

              <div style={{ flex: 1 }}>
                <div>
                  <strong>{activity.user}</strong>{" "}
                  {activity.action}{" "}
                  <span style={{ color: "#ff9a42" }}>
                    {activity.target}
                  </span>
                </div>

                <small style={{ color: "#888" }}>
                  {activity.time}
                </small>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ActivityLog;
