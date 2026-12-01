const express = require('express');
const mongoose = require('mongoose');
const Analysis = require('../models/Analysis');
const { matchResumeToJD } = require('../services/matcher');
const router = express.Router();
/**
 * Validates the POST /api/match request body.
 * Returns an error message string if invalid, or null if valid.
 */
function validateMatchRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object containing "resume" and "jd".';
  }
  const { resume, jd } = body;
  if (typeof resume !== 'string' || !resume.trim()) {
    return 'Field "resume" is required and must be a non-empty string.';
  }
  if (typeof jd !== 'string' || !jd.trim()) {
    return 'Field "jd" is required and must be a non-empty string.';
  }
  return null;
}
router.post('/', async (req, res) => {
  const validationError = validateMatchRequest(req.body);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }
  const { resume, jd } = req.body;
  const result = matchResumeToJD(resume, jd);
  let analysisId = null;
  // Only attempt persistence when MongoDB is actively connected; skip saving if DB is down.
  if (mongoose.connection.readyState === 1) {
    try {
      const saved = await Analysis.create({
        resume,
        jd,
        matchPercent: result.matchPercent,
        matched: result.matched,
        missing: result.missing,
        suggestions: result.suggestions,
      });
      analysisId = saved._id.toString();
    } catch (err) {
      console.warn('Skipping Analysis save because MongoDB write failed:', err.message);
    }
  }
  return res.status(200).json({
    matchPercent: result.matchPercent,
    matched: result.matched,
    missing: result.missing,
    suggestions: result.suggestions,
    analysisId,
  });
});
module.exports = router;