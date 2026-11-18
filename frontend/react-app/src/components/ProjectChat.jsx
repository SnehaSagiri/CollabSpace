import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import "./ProjectChat.css";

const API_URL =
  "http://localhost:5000/api/projects";

const ProjectChat = ({
  projectId,
  token,
  teamMembers = [],
}) => {
  const [messages, setMessages] =
    useState([]);

  const [message, setMessage] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [sending, setSending] =
    useState(false);

  const [editingMessage, setEditingMessage] =
    useState(null);

  const [editText, setEditText] =
    useState("");

  const messagesEndRef =
    useRef(null);

  // =================================
  // GET CURRENT USER ID
  // =================================

  const currentUserId =
    localStorage.getItem("userId");

  // =================================
  // AUTH HEADERS
  // =================================

  const getAuthHeaders = () => {
    const storedToken =
      localStorage.getItem("token");

    const activeToken =
      token || storedToken;

    return {
      Authorization: `Bearer ${activeToken}`,
    };
  };

  // =================================
  // FETCH CHAT
  // =================================

  const fetchMessages = async () => {
    if (!projectId) return;

    try {
      setLoading(true);

      const response = await fetch(
        `${API_URL}/${projectId}/chat`,
        {
          method: "GET",
          headers: getAuthHeaders(),
        }
      );

      const data =
        await response.json();

        console.log("CHAT RESPONSE:", response.status, data);

      if (!response.ok) {
  console.error("CHAT SERVER ERROR:", {
    status: response.status,
    statusText: response.statusText,
    data,
  });

  throw new Error(
    data.message ||
      data.error ||
      `Server error: ${response.status}`
  );
}

      setMessages(
        Array.isArray(data) ? data : []
      );
    } catch (err) {
      console.error(
        "Error loading chat:",
        err
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId && token) {
      fetchMessages();
    }
  }, [projectId, token]);

  // =================================
  // AUTO SCROLL
  // =================================

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // =================================
  // SEND MESSAGE
  // =================================

  const sendMessage = async () => {
    const trimmedMessage =
      message.trim();

    if (!trimmedMessage || sending) {
      return;
    }

    try {
      setSending(true);

      const response = await fetch(
        `${API_URL}/${projectId}/chat`,
        {
          method: "POST",

          headers: {
            ...getAuthHeaders(),
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            message: trimmedMessage,
          }),
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to send message"
        );
      }

      setMessages((prev) => [
        ...prev,
        data,
      ]);

      setMessage("");
    } catch (err) {
      console.error(
        "Error sending message:",
        err
      );

      alert(err.message);
    } finally {
      setSending(false);
    }
  };

  // =================================
  // ENTER TO SEND
  // =================================

  const handleKeyDown = (e) => {
    if (
      e.key === "Enter" &&
      !e.shiftKey
    ) {
      e.preventDefault();

      if (
        message.trim() &&
        !sending
      ) {
        sendMessage();
      }
    }
  };

  // =================================
  // DELETE MESSAGE
  // =================================

  const deleteMessage = async (
    messageId
  ) => {
    const confirmed =
      window.confirm(
        "Delete this message?"
      );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API_URL}/chat/${messageId}`,
        {
          method: "DELETE",

          headers: getAuthHeaders(),
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to delete message"
        );
      }

      setMessages((prev) =>
        prev.filter(
          (msg) =>
            msg._id !== messageId
        )
      );
    } catch (err) {
      console.error(
        "Error deleting message:",
        err
      );

      alert(err.message);
    }
  };

  // =================================
  // START EDIT
  // =================================

  const startEditing = (msg) => {
    setEditingMessage(msg);
    setEditText(msg.message);
  };

  // =================================
  // CANCEL EDIT
  // =================================

  const cancelEditing = () => {
    setEditingMessage(null);
    setEditText("");
  };

  // =================================
  // SAVE EDIT
  // =================================

  const saveEdit = async () => {
    const trimmedText =
      editText.trim();

    if (
      !trimmedText ||
      !editingMessage
    ) {
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/chat/${editingMessage._id}`,
        {
          method: "PUT",

          headers: {
            ...getAuthHeaders(),
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            message: trimmedText,
          }),
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to edit message"
        );
      }

      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === data._id
            ? data
            : msg
        )
      );

      cancelEditing();
    } catch (err) {
      console.error(
        "Error editing message:",
        err
      );

      alert(err.message);
    }
  };

  // =================================
  // FORMAT DATE
  // =================================

  const formatDate = (date) => {
    if (!date) return "";

    return new Date(
      date
    ).toLocaleString([], {
      dateStyle: "short",
      timeStyle: "short",
    });
  };

  // =================================
  // MEMBER COLOR
  // =================================

  const getMemberColor = (
    userId
  ) => {
    if (!userId) {
      return "#ff7200";
    }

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

    for (
      let i = 0;
      i < userId.length;
      i++
    ) {
      hash =
        userId.charCodeAt(i) +
        ((hash << 5) - hash);
    }

    return colors[
      Math.abs(hash) %
        colors.length
    ];
  };

  // =================================
  // RENDER
  // =================================

  return (
    <div className="project-chat">

      {/* =================================
          HEADER
      ================================= */}

      <div className="chat-header">

        <div>
          <h2>
            Team Chat
          </h2>

          <p>
            Communicate with your
            project members.
          </p>
        </div>

        <div className="chat-member-count">
          {teamMembers.length}{" "}
          {teamMembers.length === 1
            ? "member"
            : "members"}
        </div>

      </div>

      {/* =================================
          MESSAGES
      ================================= */}

      <div className="chat-messages">

        {loading ? (

          <div className="chat-loading">
            Loading messages...
          </div>

        ) : messages.length === 0 ? (

          <div className="chat-empty">

            <div className="chat-empty-icon">
              💬
            </div>

            <h3>
              No messages yet
            </h3>

            <p>
              Start the conversation
              with your team.
            </p>

          </div>

        ) : (

          messages.map((msg) => {

            const senderId =
              msg.sender?._id ||
              msg.sender ||
              "";

            const isOwnMessage =
              String(senderId) ===
              String(currentUserId);

            return (
              <div
                key={msg._id}
                className={`chat-message ${
                  isOwnMessage
                    ? "own-message"
                    : ""
                }`}
              >

                {/* AVATAR */}

                <div
                  className="chat-avatar"
                  style={{
                    backgroundColor:
                      getMemberColor(
                        senderId
                      ),
                  }}
                >
                  {msg.sender?.name
                    ?.charAt(0)
                    ?.toUpperCase() ||
                    "?"}
                </div>

                <div className="chat-message-body">

                  {/* NAME + TIME */}

                  <div className="chat-message-top">

                    <span className="chat-sender-name">
                      {msg.sender?.name ||
                        "Unknown user"}
                    </span>

                    <span className="chat-message-time">
                      {formatDate(
                        msg.createdAt
                      )}
                    </span>

                  </div>

                  {/* EDIT MODE */}

                  {editingMessage?._id ===
                  msg._id ? (

                    <div className="chat-edit-box">

                      <textarea
                        value={editText}
                        onChange={(e) =>
                          setEditText(
                            e.target.value
                          )
                        }
                        onKeyDown={(e) => {
                          if (
                            e.key ===
                              "Enter" &&
                            !e.shiftKey
                          ) {
                            e.preventDefault();
                            saveEdit();
                          }

                          if (
                            e.key ===
                              "Escape"
                          ) {
                            cancelEditing();
                          }
                        }}
                        autoFocus
                      />

                      <div className="chat-edit-actions">

                        <button
                          type="button"
                          onClick={
                            cancelEditing
                          }
                          className="chat-cancel-edit"
                        >
                          Cancel
                        </button>

                        <button
                          type="button"
                          onClick={
                            saveEdit
                          }
                          className="chat-save-edit"
                        >
                          Save
                        </button>

                      </div>

                    </div>

                  ) : (

                    <div className="chat-message-row">

                      <p className="chat-message-text">
                        {msg.message}

                        {msg.edited && (
                          <span className="chat-edited">
                            {" "}
                            (edited)
                          </span>
                        )}
                      </p>

                      {/* OWN MESSAGE ACTIONS */}

                      {isOwnMessage && (
                        <div className="chat-message-actions">

                          <button
                            type="button"
                            onClick={() =>
                              startEditing(
                                msg
                              )
                            }
                            title="Edit message"
                          >
                            ✏️
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              deleteMessage(
                                msg._id
                              )
                            }
                            title="Delete message"
                          >
                            🗑️
                          </button>

                        </div>
                      )}

                    </div>

                  )}

                </div>

              </div>
            );
          })

        )}

        <div
          ref={messagesEndRef}
        />

      </div>

      {/* =================================
          INPUT
      ================================= */}

      <div className="chat-input-area">

        <textarea
          value={message}
          onChange={(e) =>
            setMessage(
              e.target.value
            )
          }
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          rows="1"
          disabled={sending}
        />

        <button
          type="button"
          onClick={sendMessage}
          disabled={
            !message.trim() ||
            sending
          }
          className="chat-send-button"
        >
          {sending
            ? "Sending..."
            : "Send"}
        </button>

      </div>

      <div className="chat-input-hint">
        Press Enter to send • Shift +
        Enter for a new line
      </div>

    </div>
  );
};

export default ProjectChat;