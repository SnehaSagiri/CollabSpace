import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Signup.css";

const Signup = ({ setUserToken, setUserId }) => {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSignup = async (e) => {
    e.preventDefault();

    try {
      const res = await fetch("http://localhost:5000/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          password,
        }),
      });

      const data = await res.json();

      if (data.success) {
  alert("Account created successfully!");

  setUserToken(data.token);
  setUserId(data.user._id);

  localStorage.setItem("token", data.token);
  localStorage.setItem("userId", data.user._id);

  navigate("/dashboard");
} else {
  alert(data.message || "Signup failed");
}
    } catch (err) {
      console.error(err);
      alert("Server error. Please try again.");
    }
  };

  return (
    <div className="signup-page">

      {/* Logo */}
      <div className="signup-logo">
        <img
          src="/images/CollabSpace logoo.png"
          alt="CollabSpace Logo"
        />
      </div>

      {/* Signup Form */}
      <div className="signup-form">
        <h3>Just discovered CollabSpace?</h3>
        <h2>Sign Up</h2>

        <form onSubmit={handleSignup}>
          <input
            type="text"
            placeholder="Enter Username"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <input
            type="email"
            placeholder="Enter Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Enter Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit" className="signup-button">
            Continue
          </button>
        </form>
      </div>

    </div>
  );
};

export default Signup;