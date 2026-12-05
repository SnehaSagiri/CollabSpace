
const express = require("express");
const router = express.Router();

const {
  signup,
  login,
  getProfile,
  updateProfile
} = require("../controllers/auth");

const authMiddleware = require("../middleware/authMiddleware");

router.post("/signup", signup);
router.post("/login", login);

// Get logged-in user's profile
router.get("/profile", authMiddleware, getProfile);

// Update logged-in user's profile
router.put("/profile", authMiddleware, updateProfile);

module.exports = router;
