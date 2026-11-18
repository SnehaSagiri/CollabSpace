import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import Projects from "./pages/Projects";
import Members from "./pages/Members";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import Signup from "./pages/Signup";

function App() {
  const [userToken, setUserToken] = useState(localStorage.getItem("token") || null);
  const [userId, setUserId] = useState(localStorage.getItem("userId") || null);

  useEffect(() => {
    if (userToken) localStorage.setItem("token", userToken);
    else localStorage.removeItem("token");

    if (userId) localStorage.setItem("userId", userId);
    else localStorage.removeItem("userId");
  }, [userToken, userId]);

  return (
    <Router>
      <Routes>
        <Route
  path="/"
  element={
    <Login
      setUserToken={setUserToken}
      setUserId={setUserId}
    />
  }
/>

        <Route
  path="/signup"
  element={
    <Signup
      setUserToken={setUserToken}
      setUserId={setUserId}
    />
  }
/>

        <Route
          path="/dashboard"
          element={userToken ? <Dashboard /> : <Navigate to="/" />}
        />

        <Route
          path="/projects"
          element={
            userToken && userId ? <Projects token={userToken} userId={userId} /> : <Navigate to="/" />
          }
        />

        {/* Project Detail Page */}
        <Route
          path="/projects/:id"
          element={userToken ? <ProjectDetailPage /> : <Navigate to="/" />}
        />

        <Route
          path="/members"
          element={userToken ? <Members /> : <Navigate to="/" />}
        />

        <Route
          path="/settings"
          element={userToken ? <Settings /> : <Navigate to="/" />}
        />

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Router>
  );
}

export default App;