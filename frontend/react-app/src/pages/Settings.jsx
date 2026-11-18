import React from "react";
import Sidebar from "../components/Sidebar";
import "./Dashboard.css";

const Settings = () => {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="main-content">
        <h1>Settings</h1>

        <div className="card">
          <h3>Profile</h3>
          <p>Update your name and email</p>
          <button className="primary-btn">Edit Profile</button>
        </div>

        <div className="card">
          <h3>Security</h3>
          <p>Change your password</p>
          <button className="primary-btn">Change Password</button>
        </div>
      </div>
    </div>
  );
};

export default Settings;