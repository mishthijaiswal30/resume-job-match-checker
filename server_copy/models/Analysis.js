const mongoose = require('mongoose');
const skillResultSchema = new mongoose.Schema(
  {
    skill: { type: String, required: true },
    category: { type: String, required: true },
    frequency: { type: Number, default: 1 },
    importance: { type: Number, required: true },
    section: {
      type: String,
      enum: ['required', 'nice-to-have', 'neutral'],
      default: 'neutral',
    },
  },
  { _id: false }
);
const analysisSchema = new mongoose.Schema(
  {
    resume: {
      type: String,
      required: true,
    },
    jd: {
      type: String,
      required: true,
    },
    matchPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    matched: {
      type: [skillResultSchema],
      default: [],
    },
    missing: {
      type: [skillResultSchema],
      default: [],
    },
    suggestions: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    bufferCommands: false,
  }
);
module.exports = mongoose.model('Analysis', analysisSchema);