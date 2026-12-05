import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import Projects from "./pages/Projects";
import Members from "./pages/Members";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import Signup from "./pages/Signup";
import Profile from "./pages/Profile";
import About from "./pages/About";
import Contact from "./pages/Contact";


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
  path="/about"
  element={userToken ? <About /> : <Navigate to="/" />}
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
  path="/contact"
  element={userToken ? <Contact /> : <Navigate to="/" />}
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

        <Route
  path="/profile"
  element={userToken ? <Profile /> : <Navigate to="/" />}
/>
      </Routes>
    </Router>
  );
}

export default App;