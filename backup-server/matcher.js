const fs = require('fs');
const path = require('path');

const SKILLS_PATH = path.join(__dirname, '..', 'server', 'data', 'skills.json');
const skillsData = JSON.parse(fs.readFileSync(SKILLS_PATH, 'utf8'));

const skillByCanonical = new Map();
const protectedDigitTokens = new Set();
const phraseEntries = [];
const seenPhrases = new Set();

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPhraseRegex(phrase) {
  const escaped = escapeRegex(phrase).replace(/\s+/g, '\\s+');
  const startsWord = /^[a-z0-9]/.test(phrase);
  const endsWord = /[a-z0-9]$/.test(phrase);

  const left = startsWord
    ? phrase.length <= 2
      ? '(?<![a-z0-9_+#.-])'
      : '(?<![a-z0-9_+#])'
    : '(?<![a-z0-9_])';

  const right = endsWord
    ? phrase.length <= 2
      ? '(?![a-z0-9_+#-])'
      : '(?![a-z0-9_+#])'
    : '(?![a-z0-9_+#])';

  return new RegExp(`${left}${escaped}${right}`, 'g');
}

for (const skill of skillsData) {
  const canonical = skill.canonical.toLowerCase().trim();
  const entry = {
    canonical,
    category: skill.category,
    weight: skill.weight,
  };
  skillByCanonical.set(canonical, entry);

  const variants = [canonical, ...(skill.aliases || [])];
  for (const rawVariant of variants) {
    const phrase = rawVariant.toLowerCase().trim();
    if (!phrase) continue;

    for (const tok of phrase.split(/[\s/,-]+/)) {
      if (/\d/.test(tok)) {
        protectedDigitTokens.add(tok);
      }
    }

    if (!seenPhrases.has(phrase)) {
      seenPhrases.add(phrase);
      phraseEntries.push({
        phrase,
        canonical,
        regex: buildPhraseRegex(phrase),
      });
    }
  }
}

// Match longer phrases first so multi-word and suffixed skills (e.g. c++, c#, react native, asp.net) win
phraseEntries.sort((a, b) => b.phrase.length - a.phrase.length || a.phrase.localeCompare(b.phrase));

function normalizeLine(line) {
  let text = line.toLowerCase();

  // Strip version numbers attached to c++ / c# (e.g. "c++20", "c#12")
  text = text.replace(/(?<![a-z0-9_])(c\+\+|c#)v?\d+(?:\.\d+)*(?![a-z0-9_])/g, '$1');

  // Strip version numbers attached to words (e.g. "python3.11", "react18", "nodev20"), preserving tokens like ec2/k8s/s3
  text = text.replace(
    /(?<![a-z0-9_])([a-z]{2,})v?\d+(?:\.\d+)*(?![a-z0-9_])/g,
    (fullMatch, baseWord) => (protectedDigitTokens.has(fullMatch) ? fullMatch : baseWord)
  );

  // Strip standalone version tokens (e.g. "react 18", "node v20", "python 3.11")
  text = text.replace(/(?<=\s)v?\d+(?:\.\d+)*(?=$|[\s,.;:)!?/\\\]])/g, '');

  return text;
}

function extractFromLine(line) {
  let working = normalizeLine(line);
  const counts = new Map();

  for (const { canonical, regex } of phraseEntries) {
    regex.lastIndex = 0;
    let matchedCount = 0;
    working = working.replace(regex, (match) => {
      matchedCount += 1;
      return ' '.repeat(match.length);
    });

    if (matchedCount > 0) {
      counts.set(canonical, (counts.get(canonical) || 0) + matchedCount);
    }
  }

  return counts;
}

const REQUIRED_LABEL_RE =
  /^(?:must[\s-]?haves?(?:\s+(?:skills|qualifications|experience|technologies))?|required(?:\s+(?:skills|qualifications|experience|technologies))?|requirements)$/i;
const PREFERRED_LABEL_RE =
  /^(?:nice[\s-]?to[\s-]?haves?(?:\s+(?:skills|qualifications|experience|technologies))?|preferred(?:\s+(?:skills|qualifications|experience|technologies))?|bonus(?:\s+(?:skills|points))?|good[\s-]?to[\s-]?haves?)$/i;
const GENERIC_HEADING_RE = /^(?:#+\s+.+|[a-z][a-z\s/&'-]{1,40}:)$/i;

function classifyHeading(rawLine) {
  const trimmed = rawLine.trim();
  const cleaned = trimmed.replace(/^[#*\-•\s]+/, '').replace(/[*_]+$/g, '').trim();
  if (!cleaned) return null;

  const colonIdx = cleaned.indexOf(':');
  const label = (colonIdx !== -1 ? cleaned.slice(0, colonIdx) : cleaned).trim();
  const remainder = colonIdx !== -1 ? cleaned.slice(colonIdx + 1) : '';

  if (REQUIRED_LABEL_RE.test(label)) {
    return { section: 'required', remainder };
  }

  if (PREFERRED_LABEL_RE.test(label)) {
    return { section: 'preferred', remainder };
  }

  if (GENERIC_HEADING_RE.test(trimmed)) {
    return { section: 'neutral', remainder: '' };
  }

  return null;
}

function extractResumeSkills(resumeText) {
  const skills = new Set();
  for (const line of resumeText.split(/\r?\n/)) {
    const lineCounts = extractFromLine(line);
    for (const canonical of lineCounts.keys()) {
      skills.add(canonical);
    }
  }
  return skills;
}

function extractJobSkills(jobText) {
  const jobSkills = new Map();
  let currentSection = 'neutral';

  for (const line of jobText.split(/\r?\n/)) {
    const heading = classifyHeading(line);
    let contentLine = line;

    if (heading) {
      currentSection = heading.section;
      contentLine = heading.remainder;
    }

    if (!contentLine.trim()) continue;

    const lineCounts = extractFromLine(contentLine);
    for (const [canonical, count] of lineCounts.entries()) {
      const existing = jobSkills.get(canonical) || {
        count: 0,
        inRequired: false,
        inPreferred: false,
      };
      existing.count += count;
      if (currentSection === 'required') existing.inRequired = true;
      if (currentSection === 'preferred') existing.inPreferred = true;
      jobSkills.set(canonical, existing);
    }
  }

  return jobSkills;
}

function matchResumeToJob(resumeText, jobText) {
  const resumeSkills = extractResumeSkills(resumeText);
  const jobSkills = extractJobSkills(jobText);

  if (jobSkills.size === 0) {
    return {
      matchPercentage: 0,
      matched: [],
      missing: [],
      suggestions: ['No recognized skills found in the job description.'],
    };
  }

  const matched = [];
  const missingRaw = [];
  let matchedImportanceSum = 0;
  let totalImportanceSum = 0;

  for (const [canonical, info] of jobSkills.entries()) {
    const skillMeta = skillByCanonical.get(canonical);
    let importance = info.count + skillMeta.weight;
    if (info.inRequired) importance += 3;
    if (info.inPreferred) importance -= 2;
    importance = Math.max(1, importance);

    totalImportanceSum += importance;

    if (resumeSkills.has(canonical)) {
      matchedImportanceSum += importance;
      matched.push({ skill: canonical, importance });
    } else {
      missingRaw.push({
        skill: canonical,
        importance,
        count: info.count,
        inRequired: info.inRequired,
      });
    }
  }

  matched.sort((a, b) => b.importance - a.importance || a.skill.localeCompare(b.skill));
  missingRaw.sort(
    (a, b) =>
      b.importance - a.importance ||
      b.count - a.count ||
      a.skill.localeCompare(b.skill)
  );

  const missing = missingRaw.map((item, idx) => ({
    skill: item.skill,
    importance: item.importance,
    priority: idx + 1,
  }));

  const suggestions = missingRaw.slice(0, 5).map((item, idx) => {
    const times = item.count === 1 ? '1 time' : `${item.count} times`;
    const reqNote = item.inRequired ? ' (listed as required)' : '';
    if (idx === 0) {
      return `Add ${item.skill} first: appears ${times} in the job description${reqNote}`;
    }
    return `Consider adding ${item.skill}: appears ${times} in the job description${reqNote}`;
  });

  const matchPercentage = Math.round((matchedImportanceSum / totalImportanceSum) * 100);

  return {
    matchPercentage,
    matched,
    missing,
    suggestions,
  };
}

module.exports = { matchResumeToJob, normalizeLine };
