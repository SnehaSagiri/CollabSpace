import React from "react";
import Sidebar from "../components/Sidebar";
import "./Dashboard.css";

const Members = () => {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="main-content">
        <div className="topbar">
          <h1>Members</h1>
          <button className="primary-btn">+ Invite Member</button>
        </div>

        <div className="card">
          <h3>Sagir</h3>
          <p>Role: Admin</p>
        </div>

        <div className="card">
          <h3>John Doe</h3>
          <p>Role: Developer</p>
        </div>
      </div>
    </div>
  );
};

export default Members;