import { API_BASE_URL } from "../config/api";

import "./Login.css";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

const Login = ({ setUserToken, setUserId }) => {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const handleLogin = async (e) => {
    e.preventDefault();

    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (data.success) {
        setUserToken(data.token);
        setUserId(data.user._id);

        localStorage.setItem("token", data.token);
        localStorage.setItem("userId", data.user._id);

        navigate("/dashboard");
      } else {
        alert(data.message);
      }
    } catch (err) {
      console.error("Login error:", err);
      alert("Server error. Please check whether the backend is running.");
    }
  };

  return (
    <div className="collabspace-page">

      {/* Background video */}
      <div className="container">
        <video autoPlay muted loop playsInline className="background-clip">
          <source src="/images/video webpage2.mp4" type="video/mp4" />
        </video>
      </div>

      {/* LANDING PAGE */}
      <main className="main" id="about">

        {/* NAVBAR */}
        <nav className="navbar">
          <a className="brand" href="#about">
            <img
              src="/images/collabspace-logo.png"
              alt="CollabSpace"
            />
          </a>

          <div className="menu">
            <a href="#about">HOME</a>
            <a href="#service">FEATURES</a>
            <a href="#design">AI TOOLS</a>
            <a href="#contact">GET STARTED</a>
          </div>
        </nav>

        {/* HERO SECTION */}
        <section className="content">

          {/* LEFT SIDE */}
          <div className="hero-copy">

            <p className="eyebrow">ONE WORKSPACE. ONE TEAM.</p>

            <h1>
  Build together.
  <br />
  <span className="typing-heading">
    Create without limits.
  </span>
</h1>

            <p className="hero-description">
              CollabSpace brings your team, projects and code together.
              Manage tasks, share files, collaborate on code and use
              AI-powered tools — all in one workspace.
            </p>

            <button
              className="get-started"
              type="button"
              onClick={() => navigate("/signup")}
            >
              Get Started <span>→</span>
            </button>

            <div className="hero-caption">
              <span className="caption-line"></span>
              <p>Plan. Collaborate. Build.</p>
            </div>

          </div>

          {/* RIGHT SIDE - LOGIN */}
          <div className="login-card">

            <div className="login-heading">
              <p className="eyebrow">WELCOME BACK</p>
              <h2>Login to CollabSpace</h2>
              <p>Continue where your team left off.</p>
            </div>

            <form onSubmit={handleLogin} className="login-form">

              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button type="submit" className="login-button">
                Login
              </button>

            </form>

            <p className="signup-prompt">
              Don't have an account?{" "}
              <a
                href="/signup"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/signup");
                }}
              >
                Create an account
              </a>
            </p>

          </div>
        </section>

        <div className="scroll-indicator">
          <span></span>
          Explore CollabSpace
        </div>

      </main>

      {/* FEATURES SECTION */}
      <section className="features-section" id="service">

        <div className="section-heading">
          <p className="eyebrow">WHAT YOU CAN DO</p>
          <h2>Everything your team needs.</h2>
          <p>
            Keep your projects organized and your development workflow
            connected in one place.
          </p>
        </div>

        <div className="feature-grid">

          <article className="feature-card">
            <span className="feature-number">01</span>
            <div className="feature-symbol">◈</div>
            <h3>Project Management</h3>
            <p>
              Create projects, organize tasks, track progress and
              manage your team's work from one workspace.
            </p>
          </article>

          <article className="feature-card">
            <span className="feature-number">02</span>
            <div className="feature-symbol">⌘</div>
            <h3>Team Collaboration</h3>
            <p>
              Invite members and manage project access with
              Owner, Admin, Editor and Viewer roles.
            </p>
          </article>

          <article className="feature-card">
            <span className="feature-number">03</span>
            <div className="feature-symbol">⌁</div>
            <h3>Code & File Management</h3>
            <p>
              Organize project files, work with code in the
              integrated editor and keep track of code versions.
            </p>
          </article>

          <article className="feature-card">
            <span className="feature-number">04</span>
            <div className="feature-symbol">◉</div>
            <h3>Team Communication</h3>
            <p>
              Use project chat and activity logs to follow
              discussions and keep track of project updates.
            </p>
          </article>

        </div>
      </section>

      {/* AI TOOLS SECTION */}
      <section className="ai-section" id="design">

        <div className="ai-content">
          <p className="eyebrow">DEVELOP SMARTER</p>

          <h2>
            Meet your AI-powered
            <br />
            coding assistant.
          </h2>

          <p className="ai-description">
            Get help with your code directly inside CollabSpace.
            Use AI assistance to understand code, find issues and
            improve your development workflow.
          </p>

          <div className="ai-tools-grid">
            <div className="ai-tool">
              <span>01</span>
              <div>
                <h3>Explain</h3>
                <p>Understand unfamiliar code.</p>
              </div>
            </div>

            <div className="ai-tool">
              <span>02</span>
              <div>
                <h3>Debug</h3>
                <p>Get help identifying code issues.</p>
              </div>
            </div>

            <div className="ai-tool">
              <span>03</span>
              <div>
                <h3>Generate</h3>
                <p>Generate code with AI assistance.</p>
              </div>
            </div>

            <div className="ai-tool">
              <span>04</span>
              <div>
                <h3>Refactor</h3>
                <p>Improve existing code.</p>
              </div>
            </div>

            <div className="ai-tool">
              <span>05</span>
              <div>
                <h3>Code Review</h3>
                <p>Get AI-assisted code feedback.</p>
              </div>
            </div>

            <div className="ai-tool">
              <span>06</span>
              <div>
                <h3>Impact Analysis</h3>
                <p>Explore potential code-change impacts.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="ai-visual">
          <video autoPlay muted loop playsInline>
            <source src="/images/video webpage 4.mp4" type="video/mp4" />
          </video>
          <div className="ai-visual-overlay">
            <span className="status-dot"></span>
            AI ASSISTANCE
          </div>
        </div>

      </section>

      {/* GET STARTED SECTION */}
      <footer className="contact-section" id="contact">
        <p className="eyebrow">YOUR TEAM'S WORKSPACE</p>

        <h2>Great things happen when teams build together.</h2>

        <p>
          Bring your projects, code and collaboration into one place.
        </p>

        <button
          className="get-started footer-button"
          type="button"
          onClick={() => navigate("/signup")}
        >
          Create Your Account <span>→</span>
        </button>

        <div className="footer-bottom">
          <img src="/images/collabspace-logo.png" alt="CollabSpace" />
          <p>© 2026 CollabSpace. Built for collaboration.</p>
        </div>
      </footer>

    </div>
  );
};

export default Login;
