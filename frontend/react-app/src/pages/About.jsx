
import React from "react";
import { useNavigate } from "react-router-dom";
import "./About.css";

const features = [
  {
    icon: "fa-users",
    title: "Advanced User Authentication",
    description:
      "Ensuring secure access to the platform, our robust authentication system guarantees that only authorized personnel can manage and contribute to projects, safeguarding sensitive project data."
  },
  {
    icon: "fa-gamepad",
    title: "Customizable Project Visibility Controls",
    description:
      "Manage access levels for different project components, ensuring that confidential information remains secure while promoting transparency within the team."
  },
  {
    icon: "fa-list-check",
    title: "Role-Based Access Management",
    description:
      "Assign specific roles and permissions to team members based on their responsibilities, streamlining workflows and maximizing productivity."
  },
  {
    icon: "fa-tower-cell",
    title: "Integrated Communication Channels",
    description:
      "Collaborate through integrated communication channels, including real-time chat, discussions, and collaborative code editing."
  },
  {
    icon: "fa-gear",
    title: "Project Tracking and Management Tools",
    description:
      "Stay on top of project progress with intuitive tracking and management tools. Organize projects, manage team activities, and keep your work on track."
  },
  {
    icon: "fa-sliders",
    title: "Scalability and Flexibility",
    description:
      "Designed to accommodate projects of varying scales and complexities, CollabSpace adapts to your team's evolving collaboration needs."
  },
  {
    icon: "fa-handshake",
    title: "User-Friendly Interface",
    description:
      "With a user-centric design, intuitive navigation and a clean interface enhance the user experience, allowing teams to focus on their work."
  },
  {
    icon: "fa-people-arrows",
    title: "Support and Collaboration",
    description:
      "CollabSpace brings teams together through shared workspaces, project communication, and collaborative tools that make teamwork easier."
  }
];

function About() {
  const navigate = useNavigate();

  return (
    <div className="about-page">
      <div className="about-video-container">
        <video autoPlay muted loop playsInline className="about-background-video">
          <source src="/images/video webpage2.mp4" type="video/mp4" />
        </video>
        <div className="about-video-overlay"></div>
      </div>

      <nav className="about-navbar">
        <div className="profile-logo" onClick={() => navigate("/dashboard")}>
  <img
    src="/images/collabspace-logo.png"
    alt="CollabSpace Logo"
  />
</div>

        <div className="about-nav-actions">
          <button onClick={() => navigate("/dashboard")}>Dashboard</button>
        </div>
      </nav>

      <main className="about-content">
        <div className="about-brand-image">
          <img src="/images/collabspace-logo.png" alt="CollabSpace logo" />
        </div>

        <header className="about-heading">
          <span>DISCOVER COLLABSPACE</span>
          <h1>ABOUT <span>CollabSpace</span></h1>
          <p>
            Everything your team needs to connect, collaborate, and build
            projects together.
          </p>
        </header>

        <section className="about-features">
          {features.map((feature, index) => (
            <article className="about-card" key={feature.title}>
              <div className="about-card-icon">
                <i className={`fa-solid ${feature.icon}`}></i>
              </div>
              <h2>{feature.title}</h2>
              <p>{feature.description}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

export default About;
