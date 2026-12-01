const mongoose = require('mongoose');
const skillSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    aliases: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    bufferCommands: false,
  }
);
module.exports = mongoose.model('Skill', skillSchema);