const express = require('express');
const cors = require('cors');
const { matchResumeToJob } = require('./matcher');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.post('/api/match', (req, res) => {
  const { resumeText, jobText } = req.body || {};

  if (
    typeof resumeText !== 'string' ||
    typeof jobText !== 'string' ||
    !resumeText.trim() ||
    !jobText.trim()
  ) {
    return res.status(400).json({
      error: 'Resume and job description are required.',
    });
  }

  const result = matchResumeToJob(resumeText, jobText);
  return res.json(result);
});

app.listen(PORT, () => {
  console.log(`Backup server listening on http://localhost:${PORT}`);
});
