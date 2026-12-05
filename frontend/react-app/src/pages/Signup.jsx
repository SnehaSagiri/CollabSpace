import { API_BASE_URL } from "../config/api";

import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import "./Signup.css";

// Avatar options - IDs match the backend User model
const avatarOptions = [
  { id: "cool-cat", name: "Heartbroken", seed: "CoolCat" },
  { id: "sleepy-frog", name: "Chill", seed: "SleepyFrog" },
  { id: "sly-fox", name: "Lovebug", seed: "SlyFox" },
  { id: "panda-pal", name: "Mr. Cool", seed: "PandaPal" },
  { id: "tiny-ghost", name: "Sunny", seed: "TinyGhost" },
  { id: "magic-mushroom", name: "Big Grin", seed: "MagicMushroom" },
  { id: "robot-buddy", name: "Brainy", seed: "RobotBuddy" },
  { id: "strawberry", name: "Starstruck", seed: "Strawberry" },
  { id: "penguin", name: "Smarty", seed: "PenguinPal" },
  { id: "raccoon", name: "Masked", seed: "RaccoonPal" },
  { id: "saturn", name: "Happy Soul", seed: "SaturnPlanet" },
  { id: "cloud", name: "Sad Ninja", seed: "CloudPal" },
  { id: "avocado", name: "Grumpy", seed: "AvocadoPal" },
  { id: "dumpling", name: "Sweetheart", seed: "DumplingPal" },
  { id: "little-monster", name: "Sad Star", seed: "LittleMonster" },
  { id: "sunflower", name: "Sleepyhead", seed: "SunflowerPal" },
  { id: "cactus", name: "Blue Boss", seed: "CactusPal" },
  { id: "rocket", name: "Dreamy", seed: "RocketPal" },
  { id: "alien", name: "Shy Guy", seed: "AlienPal" },
  { id: "wizard", name: "Winkster", seed: "WizardCat" },
  { id: "matcha", name: "Sleepy Soul", seed: "MatchaCup" },
  { id: "dragon", name: "Teary Eyes", seed: "BabyDragon" },
  { id: "game-controller", name: "Moody", seed: "GameController" },
  { id: "pixel-heart", name: "Worried", seed: "PixelHeart" }
];

// Avatar illustration URL
const getAvatarUrl = (seed) =>
  `https://api.dicebear.com/9.x/fun-emoji/svg?seed=${encodeURIComponent(seed)}`;

const Signup = ({ setUserToken, setUserId }) => {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [avatar, setAvatar] = useState("cool-cat");
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const selectedAvatar = avatarOptions.find(
    (item) => item.id === avatar
  );

  const handleSignup = async (e) => {
    e.preventDefault();

    if (loading) return;

    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          username,
          email,
          password,
          avatar,
        }),
      });

      const data = await res.json();

      if (data.success) {
        alert("Account created successfully!");

        setUserToken(data.token);
        setUserId(data.user._id);

        localStorage.setItem("token", data.token);
        localStorage.setItem("userId", data.user._id);
        localStorage.setItem("avatar", data.user.avatar || avatar);

        navigate("/dashboard");
      } else {
        alert(data.message || "Signup failed");
      }
    } catch (err) {
      console.error(err);
      alert("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="signup-page">
      <div className="signup-background-glow"></div>

      <div className="signup-container">

        {/* LEFT BRANDING SECTION - UNCHANGED */}
        <section className="signup-intro">

          <Link to="/" className="signup-brand">
            <img
              src="/images/collabspace-logo.png"
              alt="CollabSpace"
            />
          </Link>

          <div className="signup-intro-content">
            <span className="signup-tagline">
              YOUR SPACE. YOUR TEAM. YOUR CODE.
            </span>

            <h1>
              Build better.
              <br />
              <span>Together.</span>
            </h1>

            <p>
              Bring your team, projects, and ideas together.
              Collaborate on code, manage projects, and make
              development smarter with AI.
            </p>

            <div className="signup-highlights">
              <div className="signup-highlight">
                <span className="highlight-icon">01</span>
                <div>
                  <h4>Collaborate seamlessly</h4>
                  <p>Work together with your team in one space.</p>
                </div>
              </div>

              <div className="signup-highlight">
                <span className="highlight-icon">02</span>
                <div>
                  <h4>Keep projects organized</h4>
                  <p>Manage files, members, and project activity.</p>
                </div>
              </div>

              <div className="signup-highlight">
                <span className="highlight-icon">03</span>
                <div>
                  <h4>Code smarter with AI</h4>
                  <p>Get assistance while building your projects.</p>
                </div>
              </div>
            </div>
          </div>

          <p className="signup-copyright">
            © 2026 CollabSpace. Built for better collaboration.
          </p>
        </section>

        {/* RIGHT SIGNUP SECTION */}
        <section className="signup-form-section">

          <div className="signup-form-card">

            <div className="signup-form-heading">
              <span className="form-eyebrow">GET STARTED FOR FREE</span>
              <h2>Create your account</h2>
              <p>Join CollabSpace and start building together.</p>
            </div>

            <form onSubmit={handleSignup}>

              <div className="signup-input-group">
                <label htmlFor="signup-name">Full name</label>
                <input
                  id="signup-name"
                  type="text"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="signup-input-group">
                <label htmlFor="signup-username">Username</label>
                <input
                  id="signup-username"
                  type="text"
                  placeholder="Choose a username"
                  value={username}
                  onChange={(e) =>
                    setUsername(
                      e.target.value.toLowerCase().replace(/\s/g, "")
                    )
                  }
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  title="Use 3-20 letters, numbers, or underscores."
                  autoComplete="username"
                  required
                />
                <small>
                  3–20 characters. Letters, numbers, and underscores.
                </small>
              </div>

              <div className="signup-input-group">
                <label htmlFor="signup-email">Email address</label>
                <input
                  id="signup-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="signup-input-group">
                <label htmlFor="signup-password">Password</label>

                <div className="signup-password-wrapper">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {/* AVATAR SELECTOR */}
              <div className="avatar-selection">

                <div className="avatar-selection-row">

                  <button
                    type="button"
                    className="avatar-picker-trigger"
                    onClick={() => setShowAvatarPicker(true)}
                    aria-expanded={showAvatarPicker}
                  >
                    <span className="avatar-picker-symbol">☺</span>
                    Choose avatar
                    <span className="avatar-chevron">⌄</span>
                  </button>

                  <div className="selected-avatar-preview">
                    <img
                      src={getAvatarUrl(selectedAvatar.seed)}
                      alt={selectedAvatar.name}
                    />
                  </div>

                  <div className="selected-avatar-info">
                    <span>Selected</span>
                    <strong>{selectedAvatar.name}</strong>
                  </div>

                </div>

                {/* AVATAR POPUP */}
                {showAvatarPicker && (
                  <div
                    className="avatar-modal-overlay"
                    onClick={() => setShowAvatarPicker(false)}
                  >
                    <div
                      className="avatar-modal"
                      role="dialog"
                      aria-modal="true"
                      aria-label="Choose your profile avatar"
                      onClick={(e) => e.stopPropagation()}
                    >

                      <div className="avatar-modal-header">
                        <div>
                          <h3>Pick your avatar</h3>
                          <p>Choose a character for your profile</p>
                        </div>

                        <button
                          type="button"
                          className="avatar-modal-close"
                          onClick={() => setShowAvatarPicker(false)}
                          aria-label="Close avatar picker"
                        >
                          ×
                        </button>
                      </div>

                      <div className="avatar-grid">
                        {avatarOptions.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className={`avatar-option ${
                              avatar === item.id ? "selected" : ""
                            }`}
                            onClick={() => {
                              setAvatar(item.id);
                              setShowAvatarPicker(false);
                            }}
                            title={item.name}
                            aria-label={`Select ${item.name}`}
                            aria-pressed={avatar === item.id}
                          >
                            <img
                              src={getAvatarUrl(item.seed)}
                              alt={item.name}
                              loading="lazy"
                            />

                            {avatar === item.id && (
                              <span className="avatar-check">✓</span>
                            )}
                          </button>
                        ))}
                      </div>

                      <p className="avatar-modal-footer">
                        Selected: <strong>{selectedAvatar.name}</strong>
                      </p>

                    </div>
                  </div>
                )}

              </div>

              <button
                type="submit"
                className="signup-button"
                disabled={loading}
              >
                {loading ? "Creating account..." : "Create Account"}
                {!loading && <span>→</span>}
              </button>

            </form>

            <div className="signup-divider">
              <span>ALREADY A MEMBER?</span>
            </div>

            <p className="signup-login-link">
              Have an account? <Link to="/">Log in</Link>
            </p>

          </div>

          <p className="signup-footer-note">
            By creating an account, you're ready to collaborate.
          </p>

        </section>

      </div>
    </div>
  );
};

export default Signup;
