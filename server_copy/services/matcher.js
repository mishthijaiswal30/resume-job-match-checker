const skillsData = require('../data/skills.json');
const { extractSkillMatches } = require('./normalize');
const REQUIRED_BONUS = 2;
const NICE_TO_HAVE_PENALTY = 1.5;
const MIN_IMPORTANCE = 0.5;
const CATEGORY_WEIGHTS = {
  language: 1.5,
  framework: 1.2,
  runtime: 1.2,
  database: 1.2,
  architecture: 1.0,
  cloud: 1.0,
  devops: 1.0,
  ai: 1.0,
  fundamentals: 1.0,
  frontend: 0.8,
  testing: 0.8,
  methodology: 0.5,
  tool: 0.5,
};
const NICE_TO_HAVE_CUE =
  /\b(?:nice[\s-]+to[\s-]+have|preferred(?:\s+skills|\s+qualifications)?|bonus(?:\s+points)?|good[\s-]+to[\s-]+have|desired(?:\s+skills)?|optional(?:\s+skills)?|pluses?)\b/i;
const REQUIRED_CUE =
  /\b(?:required(?:\s+skills)?|requirements|must[\s-]+have|mandatory|qualifications|minimum\s+qualifications|basic\s+qualifications|core\s+requirements|what\s+you\s+need|you\s+have)\b/i;
const NEUTRAL_HEADING_CUE =
  /^\s*(?:responsibilities|about\s+(?:us|the\s+role|company)|benefits|perks|compensation|role\s+overview|overview|summary|duties|what\s+you(?:'ll|\s+will)\s+do)\s*:?\s*$/i;
const INLINE_SEGMENT_SPLIT =
  /(?=(?:nice[\s-]+to[\s-]+have|preferred(?:\s+skills|\s+qualifications)?|bonus(?:\s+points)?|good[\s-]+to[\s-]+have|desired(?:\s+skills)?|optional(?:\s+skills)?|required(?:\s+skills)?|requirements|must[\s-]+have|mandatory)\s*:)/i;
const INLINE_PAREN_NICE = /\((?:[^)]*\b(?:nice[\s-]+to[\s-]+have|preferred|bonus|optional)\b[^)]*)\)/gi;
const INLINE_PAREN_REQ = /\((?:[^)]*\b(?:required|mandatory|must[\s-]+have)\b[^)]*)\)/gi;
/**
 * Determines if a segment updates the active section ('required', 'nice-to-have', or 'neutral').
 */
function detectSectionTransition(segment, currentSection) {
  const trimmed = segment.trim();
  if (!trimmed) return currentSection;
  if (NEUTRAL_HEADING_CUE.test(trimmed)) {
    return 'neutral';
  }
  // Check if the segment introduces a nice-to-have or required section/clause.
  const isHeadingLike = /:\s*$/.test(trimmed) || /^[a-z\s-]{2,40}:/i.test(trimmed) || trimmed.split(/\s+/).length <= 5;
  if (NICE_TO_HAVE_CUE.test(trimmed) && (isHeadingLike || /\bnice[\s-]+to[\s-]+have\b/i.test(trimmed))) {
    return 'nice-to-have';
  }
  if (REQUIRED_CUE.test(trimmed) && (isHeadingLike || /\bmust[\s-]+have\b/i.test(trimmed))) {
    return 'required';
  }
  return currentSection;
}
/**
 * Extracts JD skills along with occurrence frequency and required / nice-to-have section context.
 */
function analyzeJobDescription(jdText, skills = skillsData) {
  const lines = jdText.split(/\r?\n/);
  let currentSection = 'neutral';
  const skillStats = new Map();
  for (const line of lines) {
    const segments = line.split(INLINE_SEGMENT_SPLIT);
    for (const segment of segments) {
      if (!segment.trim()) continue;
      currentSection = detectSectionTransition(segment, currentSection);
      const hasInlineOverride =
        INLINE_PAREN_NICE.test(segment) || INLINE_PAREN_REQ.test(segment);
      INLINE_PAREN_NICE.lastIndex = 0;
      INLINE_PAREN_REQ.lastIndex = 0;
      const subClauses = hasInlineOverride ? segment.split(/[,;]/) : [segment];
      for (const clause of subClauses) {
        if (!clause.trim()) continue;
        let effectiveSection = currentSection;
        if (INLINE_PAREN_NICE.test(clause)) {
          effectiveSection = 'nice-to-have';
        } else if (INLINE_PAREN_REQ.test(clause)) {
          effectiveSection = 'required';
        }
        INLINE_PAREN_NICE.lastIndex = 0;
        INLINE_PAREN_REQ.lastIndex = 0;
        const matches = extractSkillMatches(clause, skills);
        for (const m of matches) {
          let entry = skillStats.get(m.skill);
          if (!entry) {
            entry = {
              skill: m.skill,
              category: m.category,
              frequency: 0,
              hasRequired: false,
              hasNiceToHave: false,
            };
            skillStats.set(m.skill, entry);
          }
          entry.frequency += 1;
          if (effectiveSection === 'required') {
            entry.hasRequired = true;
          } else if (effectiveSection === 'nice-to-have') {
            entry.hasNiceToHave = true;
          }
        }
      }
    }
  }
  const results = [];
  for (const entry of skillStats.values()) {
    // If a skill appears in both required and nice-to-have sections, required takes precedence.
    let section = 'neutral';
    if (entry.hasRequired) {
      section = 'required';
    } else if (entry.hasNiceToHave) {
      section = 'nice-to-have';
    }
    const requiredBonus = section === 'required' ? REQUIRED_BONUS : 0;
    const niceToHavePenalty = section === 'nice-to-have' ? NICE_TO_HAVE_PENALTY : 0;
    const categoryWeight = CATEGORY_WEIGHTS[entry.category] ?? 0.5;
    const rawImportance = entry.frequency + requiredBonus - niceToHavePenalty + categoryWeight;
    const importance = Number(Math.max(MIN_IMPORTANCE, rawImportance).toFixed(2));
    results.push({
      skill: entry.skill,
      category: entry.category,
      frequency: entry.frequency,
      importance,
      section,
    });
  }
  return results;
}
/**
 * Generates readable, prioritized suggestions for missing skills (already sorted by importance descending).
 */
function buildSuggestions(missingSkills) {
  return missingSkills.map((item, idx) => {
    const rank = idx + 1;
    const mentions = item.frequency === 1 ? '1 time' : `${item.frequency} times`;
    if (item.section === 'required') {
      return `#${rank} (High Priority - Required): Add "${item.skill}" (${item.category}, mentioned ${mentions} in the JD, importance ${item.importance}) to your resume if you have relevant experience.`;
    }
    if (item.section === 'nice-to-have') {
      return `#${rank} (Optional - Nice to Have): Consider adding "${item.skill}" (${item.category}, mentioned ${mentions} in the JD, importance ${item.importance}) as a bonus skill.`;
    }
    return `#${rank} (Recommended): Highlight "${item.skill}" (${item.category}, mentioned ${mentions} in the JD, importance ${item.importance}) in your skills or project experience.`;
  });
}
/**
 * Compares resume text against job description text and returns match score, matched/missing skills, and suggestions.
 */
function matchResumeToJD(resumeText, jdText, skills = skillsData) {
  const resumeMatches = extractSkillMatches(resumeText, skills);
  const resumeSkillSet = new Set(resumeMatches.map((m) => m.skill));
  const jdSkills = analyzeJobDescription(jdText, skills);
  const matched = [];
  const missing = [];
  let totalImportance = 0;
  let matchedImportance = 0;
  for (const jdSkill of jdSkills) {
    totalImportance += jdSkill.importance;
    if (resumeSkillSet.has(jdSkill.skill)) {
      matchedImportance += jdSkill.importance;
      matched.push(jdSkill);
    } else {
      missing.push(jdSkill);
    }
  }
  const sortByImportance = (a, b) =>
    b.importance - a.importance || b.frequency - a.frequency || a.skill.localeCompare(b.skill);
  matched.sort(sortByImportance);
  missing.sort(sortByImportance);
  const matchPercent =
    totalImportance === 0 ? 0 : Number(((matchedImportance / totalImportance) * 100).toFixed(2));
  const suggestions = buildSuggestions(missing);
  return {
    matchPercent,
    matched,
    missing,
    suggestions,
  };
}
module.exports = {
  REQUIRED_BONUS,
  NICE_TO_HAVE_PENALTY,
  MIN_IMPORTANCE,
  CATEGORY_WEIGHTS,
  analyzeJobDescription,
  buildSuggestions,
  matchResumeToJD,
};