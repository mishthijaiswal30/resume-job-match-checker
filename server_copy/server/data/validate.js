const fs = require("fs");
const path = require("path");

const SKILLS_PATH = path.join(__dirname, "skills.json");
const VALID_CATEGORIES = new Set([
  "language",
  "frontend",
  "backend",
  "database",
  "cloud",
  "devops",
  "tool",
  "soft",
]);

const EXPECTED_CATEGORY_WEIGHTS = {
  language: [3],
  frontend: [2, 3],
  backend: [2, 3],
  database: [2],
  cloud: [2],
  devops: [2],
  tool: [1],
  soft: [1],
};

const REQUIRED_VARIANTS = [
  "js",
  "nodejs",
  "node.js",
  "node js",
  "reactjs",
  "react.js",
  "cpp",
  "csharp",
  ".net",
  "dotnet",
];

// Known non-version tokens that contain digits (product names / numeronyms)
const ALLOWED_DIGIT_TOKENS = new Set([
  "k8s",
  "s3",
  "ec2",
  "d3",
  "d3js",
  "d3.js",
  "a11y",
  "neo4j",
  "e2e",
]);

function hasVersionNumber(text) {
  const tokens = text.split(/[\s/-]+/);
  for (const token of tokens) {
    if (ALLOWED_DIGIT_TOKENS.has(token)) continue;
    if (/\d/.test(token)) {
      return true;
    }
  }
  return false;
}

function validate() {
  const errors = [];

  // 1. Read & parse JSON
  let raw;
  try {
    raw = fs.readFileSync(SKILLS_PATH, "utf8");
  } catch (err) {
    console.error(`FAIL: Could not read ${SKILLS_PATH}: ${err.message}`);
    process.exit(1);
  }

  let skills;
  try {
    skills = JSON.parse(raw);
  } catch (err) {
    console.error(`FAIL: Invalid JSON in skills.json: ${err.message}`);
    process.exit(1);
  }

  if (!Array.isArray(skills)) {
    console.error("FAIL: Root JSON value must be an array.");
    process.exit(1);
  }

  if (skills.length !== 180) {
    errors.push(`Expected 180 skills, found ${skills.length}.`);
  }

  const canonicalSet = new Set();
  const aliasToCanonical = new Map();
  const categoryCounts = {};
  let totalAliases = 0;

  // First pass: collect canonicals and validate each skill
  skills.forEach((item, idx) => {
    const label = `Item [${idx}]`;

    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      errors.push(`${label}: must be a plain object.`);
      return;
    }

    const { canonical, aliases, category, weight } = item;

    // Validate canonical
    if (typeof canonical !== "string" || canonical.trim().length === 0) {
      errors.push(`${label}: "canonical" must be a non-empty string.`);
    } else {
      if (canonical !== canonical.toLowerCase()) {
        errors.push(`${label}: canonical "${canonical}" is not lowercase.`);
      }
      if (canonical !== canonical.trim()) {
        errors.push(`${label}: canonical "${canonical}" has leading/trailing whitespace.`);
      }
      if (canonicalSet.has(canonical)) {
        errors.push(`${label}: duplicate canonical "${canonical}".`);
      } else {
        canonicalSet.add(canonical);
      }
    }

    // Validate category
    if (typeof category !== "string" || !VALID_CATEGORIES.has(category)) {
      errors.push(`${label} (${canonical}): invalid category "${category}".`);
    } else {
      categoryCounts[category] = (categoryCounts[category] || 0) + 1;
    }

    // Validate weight
    if (!Number.isInteger(weight) || weight < 1 || weight > 3) {
      errors.push(`${label} (${canonical}): weight must be an integer 1-3, got ${weight}.`);
    } else if (
      EXPECTED_CATEGORY_WEIGHTS[category] &&
      !EXPECTED_CATEGORY_WEIGHTS[category].includes(weight)
    ) {
      errors.push(
        `${label} (${canonical}): unexpected weight ${weight} for category "${category}" (expected ${EXPECTED_CATEGORY_WEIGHTS[category].join(" or ")}).`
      );
    }

    // Validate aliases
    if (!Array.isArray(aliases) || aliases.length === 0) {
      errors.push(`${label} (${canonical}): "aliases" must be a non-empty array.`);
    } else {
      const localAliases = new Set();
      aliases.forEach((alias, aIdx) => {
        if (typeof alias !== "string" || alias.trim().length === 0) {
          errors.push(`${label} (${canonical}): alias[${aIdx}] must be a non-empty string.`);
          return;
        }
        if (alias !== alias.toLowerCase()) {
          errors.push(`${label} (${canonical}): alias "${alias}" is not lowercase.`);
        }
        if (alias !== alias.trim()) {
          errors.push(`${label} (${canonical}): alias "${alias}" has leading/trailing whitespace.`);
        }
        if (hasVersionNumber(alias)) {
          errors.push(`${label} (${canonical}): alias "${alias}" appears to contain a version number.`);
        }
        if (localAliases.has(alias)) {
          errors.push(`${label} (${canonical}): duplicate alias "${alias}" within same skill.`);
        } else {
          localAliases.add(alias);
        }

        if (aliasToCanonical.has(alias)) {
          const prev = aliasToCanonical.get(alias);
          if (prev !== canonical) {
            errors.push(
              `Duplicate alias "${alias}" found under both "${prev}" and "${canonical}".`
            );
          }
        } else {
          aliasToCanonical.set(alias, canonical);
        }
        totalAliases += 1;
      });
    }
  });

  // Second pass: ensure no alias matches a different skill's canonical
  for (const [alias, ownerCanonical] of aliasToCanonical.entries()) {
    if (canonicalSet.has(alias) && alias !== ownerCanonical) {
      errors.push(
        `Alias "${alias}" under "${ownerCanonical}" collides with another skill's canonical "${alias}".`
      );
    }
  }

  // Check required variants
  for (const variant of REQUIRED_VARIANTS) {
    if (!aliasToCanonical.has(variant)) {
      errors.push(`Missing required variant "${variant}" in aliases.`);
    }
  }

  if (errors.length > 0) {
    console.error(`Validation FAILED with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log("Validation PASSED!");
  console.log(`  Total skills:  ${skills.length}`);
  console.log(`  Total aliases: ${totalAliases}`);
  console.log("  Category breakdown:");
  for (const cat of VALID_CATEGORIES) {
    console.log(`    ${cat.padEnd(10)} ${categoryCounts[cat] || 0}`);
  }
}

validate();
