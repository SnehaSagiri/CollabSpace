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
      const res = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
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
        <video
          autoPlay
          muted
          loop
          playsInline
          className="background-clip"
        >
          <source
            src="/images/video webpage2.mp4"
            type="video/mp4"
          />
          Your browser does not support the video tag.
        </video>
      </div>

      <div className="main">

        {/* NAVBAR */}
        <div className="navbar">

          <div className="icon">
            <h2 className="logo">
              <img
                src="/images/CollabSpace logoo.png"
                alt="CollabSpace"
              />
            </h2>
          </div>

          <div className="menu">
            <ul>
              <li>
                <a href="#about">ABOUT</a>
              </li>

              <li>
                <a href="#service">SERVICE</a>
              </li>

              <li>
                <a href="#design">DESIGN</a>
              </li>

              <li>
                <a href="#contact">CONTACT</a>
              </li>
            </ul>
          </div>

          <div className="search">
            <input
              className="srch"
              type="search"
              placeholder="type To text"
            />
            <button className="btn" type="button">
              Search
            </button>
          </div>

        </div>


        {/* MAIN CONTENT */}
        <div className="content">

          <h1>
            Discover a smarter way to collaborate
          </h1>

          <h2>
            CollabSpace empowers teams to collaborate effectively and manage
            <br />
            projects with ease through its secure and user-friendly platform.
          </h2>

          <button
            className="cn"
            type="button"
            onClick={() => navigate("/signup")}
          >
            Get Started
          </button>

          <br />

          {/* Typing text */}
          <div className="typing-text">
            <p>
              Build the Future{" "}
              <span className="highlighted-text">
                Together
              </span>
            </p>
          </div>

          <div className="cont">
            <p>
              Develop, review, and debug code in a shared environment.
              Collaborate seamlessly
              <br />
              both online and offline. Communicate efficiently and leave
              feedback to resolve issues.
            </p>
          </div>


          {/* LOGIN FORM */}
          <div className="form">

            <h2>Login Here</h2>

            <form onSubmit={handleLogin}>

              <input
                type="email"
                placeholder="Enter Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <p className="link">
                <a href="#forgot-password">
                  Forgot password?
                </a>
              </p>

              <button
                type="submit"
                className="btnn"
              >
                Login
              </button>

            </form>

            <p className="link">
              Don't have an account
              <br />

              <a
                href="#signup"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/signup");
                }}
              >
                Sign up
              </a>{" "}
              here
            </p>

            <p className="liw">
              Log in with
            </p>

            <div className="icons">
              <a href="#google">
                <ion-icon name="logo-google"></ion-icon>
              </a>

              <a href="#twitter">
                <ion-icon name="logo-twitter"></ion-icon>
              </a>

              <a href="#facebook">
                <ion-icon name="logo-facebook"></ion-icon>
              </a>

              <a href="#instagram">
                <ion-icon name="logo-instagram"></ion-icon>
              </a>

              <a href="#skype">
                <ion-icon name="logo-skype"></ion-icon>
              </a>
            </div>

          </div>

        </div>
      </div>


      {/* SECOND PAGE */}
      <div className="second-page" id="service">

        <div className="sp1">

          <h2>
            Build your projects
          </h2>

          <br />

          <p>
            Collaboratively plan, allocate resources, assign tasks,
            <br />
            and schedule activities to ensure seamless project execution
          </p>

        </div>

        <div className="sp2">

          <h1>
            Code and Analyze
          </h1>

          <br />

          <p>
            Utilize integrated tools for collaborative coding,
            real-time updates,
            <br />
            and built-in features for analyzing and
            <br />
            visualizing code performance and patterns.
          </p>

          <div className="video-container">

            <video
              autoPlay
              muted
              loop
              playsInline
              className="video"
            >
              <source
                src="/images/video webpage 3.mp4"
                type="video/mp4"
              />
            </video>

          </div>

        </div>

      </div>


      {/* THIRD PAGE */}
      <div className="third-page" id="contact">

        <div className="tp1">

          <h2>
            Report Publishing
          </h2>

          <br />

          <p>
            Generate detailed code reports with customizable templates,
            <br />
            incorporate peer reviews, and export in various formats
            <br />
            with options for public or restricted access.
          </p>

        </div>

        <div className="tp2">

          <h1>
            Collaborate and Communicate
          </h1>

          <br />

          <p>
            Use integrated messaging, discussion boards, and task management
            <br />
            tools with deadlines and notifications to streamline
            <br />
            coding teamwork and track progress.
          </p>

        </div>

      </div>

    </div>
  );
};

export default Login;