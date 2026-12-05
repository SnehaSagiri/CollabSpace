import { API_BASE_URL } from "../config/api";

import React, { useCallback, useEffect, useState } from "react";
import {
  Rocket,
  CircleCheck,
  RotateCcw,
  Plus,
  Pencil,
  RefreshCw,
  UserRound,
  Users,
  UserPlus,
  UserMinus,
  ShieldCheck,
  FileText,
  FolderUp,
  Code2,
  History,
  Trash2,
  MessageCircle,
  KeyRound,
  Pin,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const API_URL = `${API_BASE_URL}/api/projects`;

// =================================
// ACTIVITY ICONS
// =================================

const ACTIVITY_ICONS = {
  "project-created": Rocket,
  "project-completed": CircleCheck,
  "project-reopened": RotateCcw,

  "task-created": Plus,
  "task-updated": Pencil,
  "task-status-changed": RefreshCw,
  "task-assigned": UserRound,
  "task-unassigned": UserMinus,
  "task-deleted": Trash2,

  "member-added": UserPlus,
  "member-joined": Users,
  "member-removed": UserMinus,
  "member-role-updated": ShieldCheck,

  "file-created": FileText,
  "file-uploaded": FolderUp,
  "file-updated": Code2,
  "file-restored": History,
  "file-deleted": Trash2,

  "chat-message-sent": MessageCircle,
  "chat-message-edited": Pencil,
  "chat-message-deleted": Trash2,

  "invite-code-regenerated": KeyRound,
};

// =================================
// FILTERS
// =================================

const FILTERS = [
  { label: "All", value: "all" },
  { label: "Projects", value: "projects" },
  { label: "Tasks", value: "tasks" },
  { label: "Members", value: "members" },
  { label: "Files", value: "files" },
  { label: "Chat", value: "chat" },
];

// =================================
// ACTIVITY LOG
// =================================

const ActivityLog = ({ projectId, token }) => {
  const [activities, setActivities] = useState([]);

  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // =================================
  // FETCH ACTIVITIES
  // =================================

  const fetchActivities = useCallback(
    async (isRefresh = false) => {
      if (!projectId || !token) {
        setLoading(false);
        return;
      }

      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError("");

        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
          category,
        });

        const response = await fetch(
          `${API_URL}/${projectId}/activities?${params}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to fetch activities"
          );
        }

        setActivities(
          Array.isArray(data.activities)
            ? data.activities
            : []
        );

        setPagination(
          data.pagination || {
            currentPage: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          }
        );
      } catch (err) {
        console.error("Activity fetch error:", err);

        setError(
          err.message || "Unable to load project activity."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [projectId, token, page, category]
  );

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  // =================================
  // CATEGORY FILTER
  // =================================

  const handleCategoryChange = (newCategory) => {
    setCategory(newCategory);
    setPage(1);
  };

  // =================================
  // FORMAT TIME
  // =================================

  const formatTime = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // =================================
  // RENDER
  // =================================

  return (
    <>
      <style>
        {`
          .activity-spin {
            animation: activity-spin 1s linear infinite;
          }

          @keyframes activity-spin {
            from {
              transform: rotate(0deg);
            }
            to {
              transform: rotate(360deg);
            }
          }
        `}
      </style>

      <div
        style={{
          background: "#0b0b0b",
          color: "#fff",
          padding: "22px",
          borderRadius: "12px",
          border: "1px solid #292929",
        }}
      >
        {/* HEADER */}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "22px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h2
              style={{
                color: "#ff7a00",
                margin: 0,
                fontSize: "21px",
              }}
            >
              Recent Activity
            </h2>

            <p
              style={{
                color: "#888",
                fontSize: "13px",
                margin: "6px 0 0",
              }}
            >
              Track what's happening in your project.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchActivities(true)}
            disabled={loading || refreshing}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              background: "#171717",
              color: "#ff9a42",
              border: "1px solid #383838",
              borderRadius: "8px",
              padding: "9px 14px",
              cursor:
                loading || refreshing ? "wait" : "pointer",
            }}
          >
            <RefreshCw
              size={15}
              className={refreshing ? "activity-spin" : ""}
            />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {/* CATEGORY FILTERS */}

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            marginBottom: "22px",
          }}
        >
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() =>
                handleCategoryChange(filter.value)
              }
              style={{
                background:
                  category === filter.value
                    ? "#ff7a00"
                    : "#191919",
                color:
                  category === filter.value
                    ? "#000"
                    : "#bbb",
                border:
                  category === filter.value
                    ? "1px solid #ff7a00"
                    : "1px solid #383838",
                borderRadius: "20px",
                padding: "7px 15px",
                fontSize: "13px",
                fontWeight:
                  category === filter.value ? "600" : "400",
                cursor: "pointer",
                transition: "0.2s ease",
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {/* ACTIVITY LIST */}

        {loading ? (
          <p style={{ color: "#999" }}>
            Loading activities...
          </p>
        ) : error ? (
          <p style={{ color: "#ff6b6b" }}>
            {error}
          </p>
        ) : activities.length === 0 ? (
          <p style={{ color: "#999" }}>
            No activities found in this category.
          </p>
        ) : (
          <div>
            {activities.map((activity) => {
              const ActivityIcon =
                ACTIVITY_ICONS[activity.action] || Pin;

              return (
                <div
                  key={activity._id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "15px",
                    padding: "16px 8px",
                    borderBottom: "1px solid #292929",
                  }}
                >
                  {/* ACTIVITY ICON */}

                  <div
                    style={{
                      width: "38px",
                      height: "38px",
                      minWidth: "38px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "rgba(255, 122, 0, 0.10)",
                      border: "1px solid rgba(255, 122, 0, 0.22)",
                      borderRadius: "10px",
                      color: "#ff8a24",
                    }}
                  >
                    <ActivityIcon
                      size={19}
                      strokeWidth={1.8}
                    />
                  </div>

                  {/* ACTIVITY DETAILS */}

                  <div
                    style={{
                      flex: 1,
                      minWidth: 0,
                      paddingTop: "2px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "14px",
                        lineHeight: "1.6",
                        color: "#ddd",
                      }}
                    >
                      <strong
                        style={{
                          color: "#fff",
                          fontWeight: 600,
                        }}
                      >
                        {activity.user?.name || "Unknown user"}
                      </strong>{" "}
                      {activity.description}
                    </div>

                    <small
                      style={{
                        display: "block",
                        color: "#888",
                        fontSize: "12px",
                        marginTop: "5px",
                      }}
                    >
                      {formatTime(activity.createdAt)}
                    </small>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* PAGINATION */}

        {!loading &&
          !error &&
          pagination.totalPages > 1 && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: "22px",
                gap: "12px",
              }}
            >
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() =>
                  setPage((previous) => previous - 1)
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  background: "#191919",
                  color: pagination.hasPreviousPage
                    ? "#fff"
                    : "#666",
                  border: "1px solid #383838",
                  borderRadius: "7px",
                  padding: "8px 13px",
                  cursor: pagination.hasPreviousPage
                    ? "pointer"
                    : "not-allowed",
                }}
              >
                <ChevronLeft size={16} />
                Previous
              </button>

              <small style={{ color: "#999" }}>
                Page {pagination.currentPage} of{" "}
                {pagination.totalPages}
              </small>

              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() =>
                  setPage((previous) => previous + 1)
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  background: "#191919",
                  color: pagination.hasNextPage
                    ? "#fff"
                    : "#666",
                  border: "1px solid #383838",
                  borderRadius: "7px",
                  padding: "8px 13px",
                  cursor: pagination.hasNextPage
                    ? "pointer"
                    : "not-allowed",
                }}
              >
                Next
                <ChevronRight size={16} />
              </button>
            </div>
          )}
      </div>
    </>
  );
};

export default ActivityLog;
