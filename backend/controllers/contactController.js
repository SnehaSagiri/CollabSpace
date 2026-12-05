
const nodemailer = require("nodemailer");

const allowedSubjects = [
  "General Inquiry",
  "Technical Support",
  "Bug Report",
  "Feature Request",
  "Feedback",
  "Other"
];

const escapeHTML = (value) => {
  return value.replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[character];
  });
};

// Brevo SMTP transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp-relay.brevo.com",
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

const sendContactMessage = async (req, res) => {
  try {
    const {
      name,
      email,
      subject,
      message,
      website
    } = req.body || {};

    // Basic anti-spam check
    if (website) {
      return res.status(200).json({
        message: "Message sent successfully."
      });
    }

    // Validate required fields
    if (!name || !email || !subject || !message) {
      return res.status(400).json({
        message: "Please complete all required fields."
      });
    }

    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim();
    const cleanSubject = String(subject).trim();
    const cleanMessage = String(message).trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({
        message: "Name must contain 2-80 characters."
      });
    }

    if (
      cleanEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      return res.status(400).json({
        message: "Please enter a valid email address."
      });
    }

    if (!allowedSubjects.includes(cleanSubject)) {
      return res.status(400).json({
        message: "Please select a valid subject."
      });
    }

    if (cleanMessage.length < 10 || cleanMessage.length > 5000) {
      return res.status(400).json({
        message: "Message must contain 10-5000 characters."
      });
    }

    // Check email configuration
    if (
  !process.env.SMTP_USER ||
  !process.env.SMTP_PASS ||
  !process.env.SMTP_FROM_EMAIL ||
  !process.env.CONTACT_TO_EMAIL
){
      console.error("Contact email configuration is missing.");

      return res.status(503).json({
        message: "Contact email service is not configured yet."
      });
    }

    const safeName = escapeHTML(cleanName);
    const safeEmail = escapeHTML(cleanEmail);
    const safeSubject = escapeHTML(cleanSubject);
    const safeMessage = escapeHTML(cleanMessage);

    await transporter.sendMail({
      from: `"CollabSpace Contact" <${process.env.SMTP_FROM_EMAIL}>`,
      to: process.env.CONTACT_TO_EMAIL,
      replyTo: cleanEmail,
      subject: `CollabSpace Contact: ${cleanSubject}`,

      text: `
New message from CollabSpace Contact Page

Name: ${cleanName}
Email: ${cleanEmail}
Subject: ${cleanSubject}

Message:
${cleanMessage}
      `,

      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color: #ff7900;">
            New CollabSpace Contact Message
          </h2>

          <p><strong>Name:</strong> ${safeName}</p>
          <p><strong>Email:</strong> ${safeEmail}</p>
          <p><strong>Subject:</strong> ${safeSubject}</p>

          <h3>Message</h3>

          <div style="
            padding: 15px;
            background: #f5f5f5;
            border-radius: 8px;
            white-space: pre-wrap;
          ">${safeMessage}</div>
        </div>
      `
    });

    return res.status(200).json({
      message: "Your message has been sent successfully."
    });

  } catch (error) {
    console.error("Contact email error:", error);

    return res.status(500).json({
      message: "Unable to send your message right now. Please try again later."
    });
  }
};

module.exports = {
  sendContactMessage
};
