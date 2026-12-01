const skillsData = require('../data/skills.json');
// Tokens whose trailing digits are part of the canonical/alias name rather than a version suffix.
const PRESERVED_ALPHANUMERIC = new Set([
  'es6',
  'es2015',
  'html5',
  'css3',
  'oauth2',
  'http2',
  'web3',
  's3',
  'ec2',
  'k8s',
  'v8',
  'sqlite3',
]);
// Lookbehind and lookahead boundaries instead of \b so special tokens like c++, c#, and .net match cleanly.
const LEFT_BOUNDARY = '(?<![a-z0-9_+#.])';
const RIGHT_BOUNDARY = '(?![a-z0-9_+#]|\\.[a-z0-9_])';
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
/**
 * Builds a single dictionary regex (longest phrases first) and a term -> canonical skill lookup map.
 */
function buildDictionaryIndex(skills = skillsData) {
  const termToSkill = new Map();
  const terms = [];
  for (const entry of skills) {
    const canonical = entry.name.toLowerCase().trim();
    const skillObj = {
      name: canonical,
      category: (entry.category || 'tool').toLowerCase().trim(),
      aliases: Array.isArray(entry.aliases) ? entry.aliases.map((a) => a.toLowerCase().trim()) : [],
    };
    const allForms = [canonical, ...skillObj.aliases];
    for (const term of allForms) {
      if (!term) continue;
      if (!termToSkill.has(term)) {
        termToSkill.set(term, skillObj);
        terms.push(term);
      }
    }
  }
 // Sort longest phrases first so multi-word or compound skills (e.g. "tailwind css", "node.js", "c++")
  // win over shorter substrings (e.g. "css", "js", "c").
  terms.sort((a, b) => b.length - a.length || a.localeCompare(b));
  const pattern = terms.map(escapeRegExp).join('|');
  const dictionaryRegex = terms.length
    ? new RegExp(`${LEFT_BOUNDARY}(?:${pattern})${RIGHT_BOUNDARY}`, 'g')
    : /$^/g;
  return { dictionaryRegex, termToSkill };
}
const DEFAULT_INDEX = buildDictionaryIndex(skillsData);
/**
 * Strips version numbers from lowercased text (e.g. "react 18" -> "react", "python3.11" -> "python", "node v20" -> "node")
 * while preserving versioned skill identifiers like "es6", "html5", "css3".
 */
function stripVersions(lowercasedText) {
  // 1. Strip spaced versions such as "react 18", "node v20", "python 3.11", "c# 12", ".net 8".
  let cleaned = lowercasedText.replace(
    /(?<=[a-z+#.])\s+v?\d+(?:\.\d+)*(?=$|[\s,;/|():.!])/g,
    ''
  );
  // 2. Strip attached versions such as "python3.11", "react18", "nodev20", "c++20",
  // while leaving preserved tokens like "es6", "html5", "css3" intact.
  cleaned = cleaned.replace(
    /(?<![a-z0-9_])([a-z+#.]+?)(v?\d+(?:\.\d+)*)(?=$|[\s,;/|():.!])/g,
    (fullMatch, base, versionPart) => {
      if (PRESERVED_ALPHANUMERIC.has(fullMatch)) {
        return fullMatch;
      }
      if (versionPart.includes('.') || versionPart.startsWith('v') || /[+#]$/.test(base) || base.length >= 3) {
        return base;
      }
      return fullMatch;
    }
  );
  return cleaned;
}
/**
 * Normalizes text by lowercasing, stripping versions, and mapping aliases to canonical skill names
 * using a single dictionary regex (longest phrases first).
 */
function normalizeText(text, skills) {
  if (typeof text !== 'string') return '';
  const index = skills ? buildDictionaryIndex(skills) : DEFAULT_INDEX;
  const lowercased = text.toLowerCase();
  const withoutVersions = stripVersions(lowercased);
  // Reset lastIndex defensively since regex has /g flag.
  index.dictionaryRegex.lastIndex = 0;
  return withoutVersions.replace(index.dictionaryRegex, (match) => {
    const skillObj = index.termToSkill.get(match);
    return skillObj ? skillObj.name : match;
  });
}
/**
 * Matches all dictionary skills in text using one regex (longest phrases first) with lookbehind/lookahead boundaries.
 * Returns array of { skill, category, index, match }.
 */
function extractSkillMatches(text, skills) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const index = skills ? buildDictionaryIndex(skills) : DEFAULT_INDEX;
  const normalized = normalizeText(text, skills);
  const matches = [];
  index.dictionaryRegex.lastIndex = 0;
  let m;
  while ((m = index.dictionaryRegex.exec(normalized)) !== null) {
    const matchedTerm = m[0];
    const skillObj = index.termToSkill.get(matchedTerm);
    if (skillObj) {
      matches.push({
        skill: skillObj.name,
        category: skillObj.category,
        index: m.index,
        match: matchedTerm,
      });
    }
  }
  return matches;
}
module.exports = {
  buildDictionaryIndex,
  stripVersions,
  normalizeText,
  extractSkillMatches,
};
