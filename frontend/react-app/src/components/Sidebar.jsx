import React from "react";
import "./Sidebar.css";
import { Link, useNavigate } from "react-router-dom";

const Sidebar = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/");
  };

  return (
    <div className="sidebar">
      <h2 className="logo">CollabSpace</h2>

      <ul className="menu">
        <li><Link to="/dashboard">🏠 Dashboard</Link></li>
        <li><Link to="/projects">📁 Projects</Link></li>
        <li><Link to="/members">👥 Members</Link></li>
        <li><Link to="/settings">⚙ Settings</Link></li>
        <li>
          <button onClick={handleLogout} className="logout-btn">
            🚪 Logout
          </button>
        </li>
      </ul>
    </div>
  );
};

export default Sidebar;