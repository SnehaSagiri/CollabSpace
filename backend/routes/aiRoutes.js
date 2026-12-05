
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const aiController = require("../controllers/aiController");

// Existing AI endpoint
router.post(
  "/ask",
  authMiddleware,
  aiController.askGemini
);

// Project-aware AI endpoint
router.post(
  "/project",
  authMiddleware,
  aiController.askProjectAI
);

// AI Code Reviewer
router.post(
  "/review",
  authMiddleware,
  aiController.reviewCode
);

// AI Impact Analyzer
router.post(
  "/impact",
  authMiddleware,
  aiController.analyzeImpact
);

module.exports = router;
