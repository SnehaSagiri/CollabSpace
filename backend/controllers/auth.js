
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Get the avatar IDs allowed by the User schema
const ALLOWED_AVATARS = User.schema.path("avatar").enumValues;

// SIGNUP CONTROLLER
exports.signup = async (req, res) => {
  try {
    let { name, email, password, username, avatar } = req.body;

    if (!name || !email || !password || !username) {
      return res.status(400).json({
        message: "All fields, including username, are required"
      });
    }

    name = name.trim();
    email = email.trim().toLowerCase();
    username = username.trim().toLowerCase();
    avatar = avatar || "cool-cat";

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return res.status(400).json({
        message:
          "Username must be 3-20 characters and contain only letters, numbers, and underscores"
      });
    }

    if (!ALLOWED_AVATARS.includes(avatar)) {
      return res.status(400).json({
        message: "Please select a valid profile avatar"
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        message: "Email is already registered"
      });
    }

    const existingUsername = await User.findOne({ username });

    if (existingUsername) {
      return res.status(409).json({
        message: "Username is already taken. Please choose another."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name,
      username,
      email,
      password: hashedPassword,
      avatar
    });

    await newUser.save();

    const token = jwt.sign(
      { id: newUser._id },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(201).json({
      success: true,
      user: {
        _id: newUser._id,
        name: newUser.name,
        username: newUser.username,
        email: newUser.email,
        avatar: newUser.avatar,
        profilePicture: newUser.profilePicture,
        createdAt: newUser.createdAt
      },
      token
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email or username is already taken"
      });
    }

    console.error("Signup error:", error);

    return res.status(500).json({
      message: "Server error. Please try again."
    });
  }
};


// LOGIN CONTROLLER
exports.login = async (req, res) => {
  try {
    let { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    email = email.trim().toLowerCase();

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid credentials"
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid credentials"
      });
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        avatar: user.avatar || "cool-cat",
        profilePicture: user.profilePicture || "",
        createdAt: user.createdAt
      },
      token
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Server error. Please try again."
    });
  }
};


// GET LOGGED-IN USER PROFILE
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    return res.json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        avatar: user.avatar || "cool-cat",
        profilePicture: user.profilePicture || "",
        createdAt: user.createdAt
      }
    });

  } catch (error) {
    console.error("Get profile error:", error);

    return res.status(500).json({
      message: "Failed to fetch profile"
    });
  }
};


// UPDATE LOGGED-IN USER PROFILE
exports.updateProfile = async (req, res) => {
  try {
    const { name, username, email, avatar } = req.body;

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    // Validate name
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        message: "Full name is required"
      });
    }

    // Normalize values
    const updatedName = name.trim();
    const updatedUsername =
      typeof username === "string"
        ? username.trim().toLowerCase()
        : "";

    const updatedEmail =
      typeof email === "string"
        ? email.trim().toLowerCase()
        : "";

    // Validate username
    if (!/^[a-z0-9_]{3,20}$/.test(updatedUsername)) {
      return res.status(400).json({
        message:
          "Username must be 3-20 characters and contain only letters, numbers, and underscores"
      });
    }

    // Validate email
    if (
      !updatedEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updatedEmail)
    ) {
      return res.status(400).json({
        message: "Please enter a valid email address"
      });
    }

    // Validate avatar
    const updatedAvatar = avatar || user.avatar || "cool-cat";

    if (!ALLOWED_AVATARS.includes(updatedAvatar)) {
      return res.status(400).json({
        message: "Please select a valid profile avatar"
      });
    }

    // Check if another user already uses this username
    const existingUsername = await User.findOne({
      username: updatedUsername,
      _id: { $ne: user._id }
    });

    if (existingUsername) {
      return res.status(409).json({
        message: "Username is already taken. Please choose another."
      });
    }

    // Check if another user already uses this email
    const existingEmail = await User.findOne({
      email: updatedEmail,
      _id: { $ne: user._id }
    });

    if (existingEmail) {
      return res.status(409).json({
        message: "Email is already registered to another account."
      });
    }

    // Update permitted fields only
    user.name = updatedName;
    user.username = updatedUsername;
    user.email = updatedEmail;
    user.avatar = updatedAvatar;

    await user.save();

    return res.json({
      success: true,
      message: "Profile updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        profilePicture: user.profilePicture || "",
        createdAt: user.createdAt
      }
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email or username is already taken"
      });
    }

    console.error("Update profile error:", error);

    return res.status(500).json({
      message: "Failed to update profile"
    });
  }
};
