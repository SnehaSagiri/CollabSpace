import { API_BASE_URL } from "../config/api";
import React, { useCallback, useEffect, useState } from "react";
import "./TaskBoard.css";

const API_URL = `${API_BASE_URL}/api/projects`;

// =================================
// MEMBER COLOR
// =================================

const getMemberColor = (userId) => {
  if (!userId) return "#ff7200";

  const colors = [
    "#ff7200",
    "#00bcd4",
    "#9c27b0",
    "#4caf50",
    "#e91e63",
    "#3f51b5",
    "#ffc107",
    "#00a884",
    "#ff4d4d",
    "#7c4dff",
  ];

  let hash = 0;

  for (let i = 0; i < userId.length; i++) {
    hash =
      userId.charCodeAt(i) +
      ((hash << 5) - hash);
  }

  return colors[Math.abs(hash) % colors.length];
};

const TaskBoard = ({
  projectId,
  token,
  teamMembers = [],
}) => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewingActivity, setViewingActivity] =
    useState(null);

  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] =
    useState(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] =
    useState("");
  const [priority, setPriority] =
    useState("Medium");
  const [assignedTo, setAssignedTo] =
    useState("");

  // =================================
  // FETCH TASKS
  // =================================



  // =================================
  // FETCH TASKS
  // =================================

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);

      const response = await fetch(
        `${API_URL}/${projectId}/tasks`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to fetch tasks"
        );
      }

      setTasks(data);
    } catch (err) {
      console.error("Error fetching tasks:", err);
    } finally {
      setLoading(false);
    }
  }, [projectId, token]);

  useEffect(() => {
    if (projectId && token) {
      fetchTasks();
    }
  }, [projectId, token, fetchTasks]);


  // =================================
  // RESET FORM
  // =================================

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPriority("Medium");
    setAssignedTo("");
    setEditingTask(null);
    setShowForm(false);
  };

  // =================================
  // OPEN EDIT
  // =================================

  const handleEdit = (task) => {
    setEditingTask(task);

    setTitle(task.title);
    setDescription(
      task.description || ""
    );
    setPriority(
      task.priority || "Medium"
    );

    setAssignedTo(
      task.assignedTo?._id ||
        task.assignedTo ||
        ""
    );

    setShowForm(true);
  };

  // =================================
  // SAVE TASK
  // =================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title.trim()) {
      alert("Please enter a task title.");
      return;
    }

    try {
      const isEditing =
        Boolean(editingTask);

      const url = isEditing
        ? `${API_URL}/tasks/${editingTask._id}`
        : `${API_URL}/${projectId}/tasks`;

      const response = await fetch(url, {
        method: isEditing
          ? "PUT"
          : "POST",

        headers: {
          "Content-Type":
            "application/json",

          Authorization: `Bearer ${token}`,
        },

        body: JSON.stringify({
          title: title.trim(),
          description:
            description.trim(),
          priority,
          assignedTo:
            assignedTo || null,
        }),
      });

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to save task"
        );
      }

      if (isEditing) {
        setTasks((prevTasks) =>
          prevTasks.map((task) =>
            task._id === data._id
              ? data
              : task
          )
        );

        // Keep activity modal updated
        if (
          viewingActivity &&
          viewingActivity._id === data._id
        ) {
          setViewingActivity(data);
        }
      } else {
        setTasks((prevTasks) => [
          ...prevTasks,
          data,
        ]);
      }

      resetForm();
    } catch (err) {
      console.error(
        "Error saving task:",
        err
      );

      alert(err.message);
    }
  };

  // =================================
  // DELETE TASK
  // =================================

  const handleDelete = async (taskId) => {
    const confirmed =
      window.confirm(
        "Are you sure you want to delete this task?"
      );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API_URL}/tasks/${taskId}`,
        {
          method: "DELETE",

          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to delete task"
        );
      }

      setTasks((prevTasks) =>
        prevTasks.filter(
          (task) =>
            task._id !== taskId
        )
      );

      // Close activity modal if it
      // belongs to the deleted task
      if (
        viewingActivity &&
        viewingActivity._id === taskId
      ) {
        setViewingActivity(null);
      }
    } catch (err) {
      console.error(
        "Error deleting task:",
        err
      );

      alert(err.message);
    }
  };

  // =================================
  // CHANGE STATUS
  // =================================

  const handleStatusChange = async (
    task,
    newStatus
  ) => {
    try {
      const response = await fetch(
        `${API_URL}/tasks/${task._id}`,
        {
          method: "PUT",

          headers: {
            "Content-Type":
              "application/json",

            Authorization: `Bearer ${token}`,
          },

          body: JSON.stringify({
            status: newStatus,
          }),
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to update task"
        );
      }

      setTasks((prevTasks) =>
        prevTasks.map((item) =>
          item._id === task._id
            ? data
            : item
        )
      );

      // If activity modal is open
      // for this task, update it too.
      if (
        viewingActivity &&
        viewingActivity._id ===
          task._id
      ) {
        setViewingActivity(data);
      }
    } catch (err) {
      console.error(
        "Error updating task:",
        err
      );

      alert(err.message);
    }
  };

  // =================================
  // ACTIVITY TEXT
  // =================================

  const formatActivity = (
    activity
  ) => {
    const userName =
      activity.user?.name ||
      "Unknown user";

    switch (activity.action) {
      case "created":
        return `${userName} created this task`;

      case "status-changed":
        return `${userName} changed status from "${formatStatus(
          activity.fromStatus
        )}" to "${formatStatus(
          activity.toStatus
        )}"`;

      case "edited":
        return `${userName} edited this task`;

      case "assigned":
        return `${userName} changed the task assignment`;

      case "deleted":
        return `${userName} deleted this task`;

      default:
        return `${userName} made a change`;
    }
  };

  // =================================
  // FORMAT STATUS
  // =================================

  const formatStatus = (status) => {
    switch (status) {
      case "todo":
        return "To Do";

      case "in-progress":
        return "In Progress";

      case "done":
        return "Done";

      default:
        return status || "Unknown";
    }
  };

  // =================================
  // FORMAT DATE
  // =================================

  const formatDate = (date) => {
    if (!date) return "";

    return new Date(
      date
    ).toLocaleString();
  };

  // =================================
  // TASK COLUMNS
  // =================================

  const columns = [
    {
      key: "todo",
      label: "To Do",
    },

    {
      key: "in-progress",
      label: "In Progress",
    },

    {
      key: "done",
      label: "Done",
    },
  ];

  // =================================
  // RENDER
  // =================================

  return (
    <div className="task-board-container">

      {/* =================================
          HEADER
      ================================= */}

      <div className="task-board-topbar">

        <div>
          <h2>
            Project Tasks
          </h2>

          <p>
            Manage and track your
            team's work.
          </p>
        </div>

        <button
          className="add-task-button"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          + Add Task
        </button>

      </div>

      {/* =================================
          TASK FORM
      ================================= */}

      {showForm && (
        <div className="task-form-overlay">

          <form
            className="task-form"
            onSubmit={handleSubmit}
          >

            <div className="task-form-header">

              <h3>
                {editingTask
                  ? "Edit Task"
                  : "Create Task"}
              </h3>

              <button
                type="button"
                className="close-task-form"
                onClick={resetForm}
              >
                ×
              </button>

            </div>

            <label>
              Task Title
            </label>

            <input
              type="text"
              value={title}
              onChange={(e) =>
                setTitle(
                  e.target.value
                )
              }
              placeholder="Enter task title"
              autoFocus
            />

            <label>
              Description
            </label>

            <textarea
              value={description}
              onChange={(e) =>
                setDescription(
                  e.target.value
                )
              }
              placeholder="Describe the task..."
              rows="4"
            />

            <label>
              Priority
            </label>

            <select
              value={priority}
              onChange={(e) =>
                setPriority(
                  e.target.value
                )
              }
            >
              <option value="Low">
                Low
              </option>

              <option value="Medium">
                Medium
              </option>

              <option value="High">
                High
              </option>
            </select>

            <label>
              Assign To
            </label>

            <select
              value={assignedTo}
              onChange={(e) =>
                setAssignedTo(
                  e.target.value
                )
              }
            >
              <option value="">
                Unassigned
              </option>

              {teamMembers.map(
                (member) => (
                  <option
                    key={member._id}
                    value={member._id}
                  >
                    {member.name}
                  </option>
                )
              )}
            </select>

            <div className="task-form-actions">

              <button
                type="button"
                className="cancel-task-button"
                onClick={resetForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="save-task-button"
              >
                {editingTask
                  ? "Save Changes"
                  : "Create Task"}
              </button>

            </div>

          </form>

        </div>
      )}

      {/* =================================
          BOARD
      ================================= */}

      {loading ? (

        <div className="tasks-loading">
          Loading tasks...
        </div>

      ) : (

        <div className="task-board">

          {columns.map(
            (column) => {

              const columnTasks =
                tasks.filter(
                  (task) =>
                    task.status ===
                    column.key
                );

              return (
                <div
                  key={column.key}
                  className="task-column"
                >

                  <div className="task-column-header">

                    <h2>
                      {column.label}
                    </h2>

                    <span className="task-count">
                      {
                        columnTasks.length
                      }
                    </span>

                  </div>

                  <div className="task-list">

                    {columnTasks.length ===
                    0 ? (

                      <div className="empty-task-column">
                        No tasks
                      </div>

                    ) : (

                      columnTasks.map(
                        (task) => (

                          <div
                            key={task._id}
                            className="task-card"
                          >

                            {/* TASK HEADER */}

                            <div className="task-card-top">

                              <span className="task-card-title">
                                {task.title}
                              </span>

                              <div className="task-actions">

                                {/* EDIT */}

                                <button
                                  onClick={() =>
                                    handleEdit(
                                      task
                                    )
                                  }
                                  title="Edit task"
                                >
                                  ✏️
                                </button>

                                {/* ACTIVITY */}

                                <button
                                  onClick={() =>
                                    setViewingActivity(
                                      task
                                    )
                                  }
                                  title="View activity"
                                >
                                  🕘
                                </button>

                                {/* DELETE */}

                                <button
                                  onClick={() =>
                                    handleDelete(
                                      task._id
                                    )
                                  }
                                  title="Delete task"
                                >
                                  🗑️
                                </button>

                              </div>

                            </div>

                            {/* DESCRIPTION */}

                            {task.description && (
                              <p className="task-description">
                                {
                                  task.description
                                }
                              </p>
                            )}

                            {/* META */}

                            <div className="task-card-meta">

                              <span
                                className={`task-priority priority-${task.priority?.toLowerCase()}`}
                              >
                                {
                                  task.priority
                                }
                              </span>

                              {task.assignedTo && (
                                <span className="task-assignee">
                                  👤{" "}
                                  {task
                                    .assignedTo
                                    .name ||
                                    "Assigned"}
                                </span>
                              )}

                            </div>

                            {/* STATUS */}

                            <select
                              className="task-status-select"
                              value={
                                task.status
                              }
                              onChange={(e) =>
                                handleStatusChange(
                                  task,
                                  e.target.value
                                )
                              }
                            >

                              <option value="todo">
                                To Do
                              </option>

                              <option value="in-progress">
                                In Progress
                              </option>

                              <option value="done">
                                Done
                              </option>

                            </select>

                          </div>

                        )
                      )

                    )}

                  </div>

                </div>
              );
            }
          )}

        </div>

      )}

      {/* =================================
          ACTIVITY MODAL
      ================================= */}

      {viewingActivity && (

        <div
          className="activity-overlay"
          onClick={() =>
            setViewingActivity(null)
          }
        >

          <div
            className="activity-modal"
            onClick={(e) =>
              e.stopPropagation()
            }
          >

            {/* ACTIVITY HEADER */}

            <div className="activity-header">

              <div>

                <h2>
                  Task Activity
                </h2>

                <p>
                  {
                    viewingActivity.title
                  }
                </p>

              </div>

              <button
                className="activity-close"
                onClick={() =>
                  setViewingActivity(
                    null
                  )
                }
              >
                ×
              </button>

            </div>

            {/* ACTIVITY LIST */}

            <div className="activity-list">

              {viewingActivity.activity &&
              viewingActivity.activity
                .length > 0 ? (

                [
                  ...viewingActivity.activity,
                ]
                  .reverse()
                  .map(
                    (activity) => (

                      <div
                        className="activity-item"
                        key={activity._id}
                      >

                        {/* MEMBER COLOR DOT */}

                        <div
                          className="activity-dot"
                          style={{
                            backgroundColor:
                              getMemberColor(
                                activity
                                  .user?._id
                              ),
                          }}
                        ></div>

                        <div className="activity-content">

                          <p>
                            {formatActivity(
                              activity
                            )}
                          </p>

                          <span>
                            {formatDate(
                              activity.createdAt
                            )}
                          </span>

                        </div>

                      </div>

                    )
                  )

              ) : (

                <p className="no-activity">
                  No activity recorded yet.
                </p>

              )}

            </div>

          </div>

        </div>

      )}

    </div>
  );
};

export default TaskBoard;