
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    username: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 20,
      match: /^[a-z0-9_]+$/
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },

    // Selected CollabSpace avatar ID
    avatar: {
      type: String,
      enum: [
        "cool-cat",
        "sleepy-frog",
        "sly-fox",
        "panda-pal",
        "tiny-ghost",
        "magic-mushroom",
        "robot-buddy",
        "strawberry",
        "penguin",
        "raccoon",
        "saturn",
        "cloud",
        "avocado",
        "dumpling",
        "little-monster",
        "sunflower",
        "cactus",
        "rocket",
        "alien",
        "wizard",
        "matcha",
        "dragon",
        "game-controller",
        "pixel-heart"
      ],
      default: "cool-cat"
    },

    // Kept for compatibility with profile-photo functionality
    profilePicture: {
      type: String,
      default: ""
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
