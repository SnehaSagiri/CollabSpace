import { API_BASE_URL } from "../config/api";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Contact.css";

const API_URL = `${API_BASE_URL}/api/contact`;

function Contact() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
    website: ""
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setSuccess("");
    setError("");

    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to send message.");
      }

      setSuccess("Your message has been sent successfully. Thank you for contacting us!");

      setFormData({
        name: "",
        email: "",
        subject: "",
        message: "",
        website: ""
      });
    } catch (err) {
      console.error("Contact form error:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="contact-page">

      {/* NAVBAR */}
      <nav className="contact-navbar">

        <div
          className="contact-logo"
          onClick={() => navigate("/dashboard")}
        >
          <img
            src="/images/collabspace-logo.png"
            alt="CollabSpace Logo"
          />
        </div>

        <div className="contact-nav-actions">
          <button onClick={() => navigate("/dashboard")}>
            Dashboard
          </button>
        </div>

      </nav>

      {/* MAIN CONTENT */}
      <main className="contact-container">

        <section className="contact-heading">
          <span>WE'RE HERE TO HELP</span>

          <h1>
            Get in <span>Touch</span>
          </h1>

          <p>
            Have a question, need assistance, or want to share an idea?
            Send us a message and we'll be happy to hear from you.
          </p>
        </section>

        <section className="contact-content">

          {/* LEFT INFORMATION */}
          <div className="contact-information">

            <h2>Let's Talk</h2>

            <p className="contact-info-description">
              We're always looking to improve CollabSpace.
              Whether you have a technical issue, a suggestion,
              or a general question, feel free to contact us.
            </p>

            <div className="contact-info-item">
              <div className="contact-info-icon">
                <span>✉</span>
              </div>

              <div>
                <h3>Email Support</h3>
                <p>Send your queries through our contact form.</p>
              </div>
            </div>

            <div className="contact-info-item">
              <div className="contact-info-icon">
                <span>◇</span>
              </div>

              <div>
                <h3>Technical Assistance</h3>
                <p>Report bugs or problems you encounter.</p>
              </div>
            </div>

            <div className="contact-info-item">
              <div className="contact-info-icon">
                <span>↗</span>
              </div>

              <div>
                <h3>Suggestions & Feedback</h3>
                <p>Share ideas that can make CollabSpace better.</p>
              </div>
            </div>

          </div>

          {/* CONTACT FORM */}
          <div className="contact-form-card">

            <h2>Send Us a Message</h2>

            <p className="contact-form-subtitle">
              Fill out the form below and send us your message.
            </p>

            {success && (
              <div className="contact-success">
                {success}
              </div>
            )}

            {error && (
              <div className="contact-error">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>

              <div className="contact-form-group">
                <label htmlFor="contact-name">Full Name</label>

                <input
                  id="contact-name"
                  type="text"
                  name="name"
                  placeholder="Enter your full name"
                  value={formData.name}
                  onChange={handleChange}
                  maxLength={80}
                  required
                />
              </div>

              <div className="contact-form-group">
                <label htmlFor="contact-email">Email Address</label>

                <input
                  id="contact-email"
                  type="email"
                  name="email"
                  placeholder="Enter your email address"
                  value={formData.email}
                  onChange={handleChange}
                  maxLength={254}
                  required
                />
              </div>

              <div className="contact-form-group">
                <label htmlFor="contact-subject">Subject</label>

                <select
                  id="contact-subject"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select a subject</option>
                  <option value="General Inquiry">General Inquiry</option>
                  <option value="Technical Support">Technical Support</option>
                  <option value="Bug Report">Bug Report</option>
                  <option value="Feature Request">Feature Request</option>
                  <option value="Feedback">Feedback</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="contact-form-group">
                <label htmlFor="contact-message">Message</label>

                <textarea
                  id="contact-message"
                  name="message"
                  placeholder="Write your message here..."
                  value={formData.message}
                  onChange={handleChange}
                  rows={5}
                  maxLength={5000}
                  required
                />
              </div>

              {/* Hidden anti-spam field */}
              <div className="contact-honeypot" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  type="text"
                  name="website"
                  value={formData.website}
                  onChange={handleChange}
                  tabIndex="-1"
                  autoComplete="off"
                />
              </div>

              <button
                type="submit"
                className="contact-submit-btn"
                disabled={loading}
              >
                {loading ? "Sending Message..." : "Send Message"}
                {!loading && <span> →</span>}
              </button>

            </form>

          </div>

        </section>

      </main>

      <footer className="contact-footer">
        <p>© {new Date().getFullYear()} CollabSpace. All rights reserved.</p>
      </footer>

    </div>
  );
}

export default Contact;