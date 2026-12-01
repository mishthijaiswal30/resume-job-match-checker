const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { normalizeText, extractSkillMatches } = require('../services/normalize');
const {
  REQUIRED_BONUS,
  NICE_TO_HAVE_PENALTY,
  MIN_IMPORTANCE,
  CATEGORY_WEIGHTS,
  analyzeJobDescription,
  matchResumeToJD,
} = require('../services/matcher');
const Analysis = require('../models/Analysis');
const { app } = require('../server/index');
function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}
describe('services/normalize', () => {
  it('lowercases text and strips versions (React 18, Python3.11, Node v20)', () => {
    const out = normalizeText('Built apps with React 18, Python3.11, and Node v20.');
    assert.match(out, /\breact\b/);
    assert.match(out, /\bpython\b/);
    assert.match(out, /\bnode\b/);
    assert.doesNotMatch(out, /18|3\.11|v20/);
  });
  it('maps aliases to canonical names (js, ES6 -> javascript; nodejs, Node.js -> node; reactjs -> react)', () => {
    const out = normalizeText('JS, ES6, nodejs, Node.js, ReactJS');
    assert.equal(out, 'javascript, javascript, node, node, react');
  });
  it('handles special tokens c++, c#, and .net with lookbehind/lookahead instead of \\b', () => {
    const matches = extractSkillMatches('Proficient in C++, C#/C++, and .NET 8 (plus C++20).');
    const names = matches.map((m) => m.skill);
    assert.deepEqual(names, ['c++', 'c#', 'c++', '.net', 'c++']);
  });
  it('does not falsely match .net or js inside domain/file names', () => {
    const matches = extractSkillMatches('Visit example.net and inspect bundle.js for details.');
    assert.deepEqual(matches, []);
  });
  it('does not falsely match .net or js inside domain/file names', () => {
    const matches = extractSkillMatches('Visit example.net and inspect bundle.js for details.');
    assert.deepEqual(matches, []);
  });
  it('matches longest phrases first with a single regex', () => {
    const matches = extractSkillMatches('Used Tailwind CSS, React Native, ASP.NET, and Node.js.');
    const names = matches.map((m) => m.skill);
    assert.deepEqual(names, ['tailwind css', 'react native', 'asp.net', 'node']);
  });
});
describe('services/matcher', () => {
  it('counts JD frequency, detects required and nice-to-have sections, and applies exact importance formula', () => {
    const jd = `
Required Skills:
- ES6 and Node.js
- We build APIs in Node v20
Nice to Have:
- Jira
- Docker
`;
    const analyzed = analyzeJobDescription(jd);
    const bySkill = Object.fromEntries(analyzed.map((item) => [item.skill, item]));
    // node: freq=2, required (+2), runtime (+1.2) => 5.2
    assert.equal(bySkill.node.frequency, 2);
    assert.equal(bySkill.node.section, 'required');
    assert.equal(bySkill.node.importance, 2 + REQUIRED_BONUS + CATEGORY_WEIGHTS.runtime);
    // javascript: freq=1, required (+2), language (+1.5) => 4.5
    assert.equal(bySkill.javascript.frequency, 1);
    assert.equal(bySkill.javascript.section, 'required');
    assert.equal(bySkill.javascript.importance, 1 + REQUIRED_BONUS + CATEGORY_WEIGHTS.language);
    // jira: freq=1, nice-to-have (-1.5), tool (+0.5) => 0 -> clamped to MIN_IMPORTANCE (0.5)
    assert.equal(bySkill.jira.frequency, 1);
    assert.equal(bySkill.jira.section, 'nice-to-have');
    assert.equal(
      bySkill.jira.importance,
      Math.max(MIN_IMPORTANCE, 1 - NICE_TO_HAVE_PENALTY + CATEGORY_WEIGHTS.tool)
    );
    assert.equal(bySkill.jira.importance, 0.5);
    // docker: freq=1, nice-to-have (-1.5), devops (+1.0) => 0.5
    assert.equal(bySkill.docker.section, 'nice-to-have');
    assert.equal(bySkill.docker.importance, 0.5);
  });
  it('computes matchPercent = matchedImportance / totalImportance * 100 and ranks missing skills with suggestions', () => {
    const resume = 'Senior engineer experienced in React 18, JS, and Node.js.';
    const jd = `
Requirements:
- ReactJS and TypeScript
- Node v20 and PostgreSQL
- TypeScript microservices
Preferred:
- Jira
`;
    const result = matchResumeToJD(resume, jd);
    // Total JD skills:
    // typescript: freq 2 + req 2 + lang 1.5 = 5.5 (missing)
    // postgresql: freq 1 + req 2 + db 1.2 = 4.2 (missing)
    // react: freq 1 + req 2 + framework 1.2 = 4.2 (matched)
    // node: freq 1 + req 2 + runtime 1.2 = 4.2 (matched)
    // microservices: freq 1 + req 2 + arch 1.0 = 4.0 (missing)
    // jira: freq 1 - nice 1.5 + tool 0.5 = 0 -> 0.5 (missing)
    // matched = 4.2 + 4.2 = 8.4; total = 8.4 + 5.5 + 4.2 + 4.0 + 0.5 = 22.6
    const expectedPercent = Number(((8.4 / 22.6) * 100).toFixed(2));
    assert.equal(result.matchPercent, expectedPercent);
    assert.deepEqual(
      result.matched.map((m) => m.skill),
      ['node', 'react']
    );
    assert.deepEqual(
      result.missing.map((m) => m.skill),
      ['typescript', 'postgresql', 'microservices', 'jira']
    );
    assert.equal(result.suggestions.length, result.missing.length);
    assert.match(result.suggestions[0], /typescript/i);
    assert.match(result.suggestions[0], /High Priority - Required/i);
    assert.match(result.suggestions[3], /jira/i);
    assert.match(result.suggestions[3], /Optional - Nice to Have/i);
  });
  it('handles JDs with no recognized dictionary skills without NaN', () => {
    const result = matchResumeToJD('React 18 developer', 'Looking for an enthusiastic team player.');
    assert.equal(result.matchPercent, 0);
    assert.deepEqual(result.matched, []);
    assert.deepEqual(result.missing, []);
    assert.deepEqual(result.suggestions, []);
  });
});
describe('POST /api/match', () => {
  const originalCreate = Analysis.create;
  const originalReadyStateDesc = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
  afterEach(() => {
    Analysis.create = originalCreate;
    if (originalReadyStateDesc) {
      Object.defineProperty(mongoose.connection, 'readyState', originalReadyStateDesc);
    }
  });
  it('returns 200 with match results and analysisId=null when MongoDB is down', async () => {
    const { server, baseUrl } = await startTestServer();
    try {
      const res = await fetch(`${baseUrl}/api/match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume: 'Experienced with ES6, ReactJS, C#, and .NET 8.',
          jd: 'Required: JavaScript, React 18, .NET, and C++.',
        }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(typeof body.matchPercent, 'number');
      assert.ok(body.matchPercent > 0 && body.matchPercent < 100);
      assert.ok(Array.isArray(body.matched));
      assert.ok(Array.isArray(body.missing));
      assert.ok(Array.isArray(body.suggestions));
      assert.equal(body.analysisId, null);
      assert.deepEqual(
        body.missing.map((m) => m.skill),
        ['c++']
      );
    } finally {
      server.close();
    }
  });
  it('persists Analysis and returns analysisId when MongoDB is connected', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      get: () => 1,
    });
    Analysis.create = async (doc) => ({ ...doc, _id: { toString: () => '507f1f77bcf86cd799439011' } });
    const { server, baseUrl } = await startTestServer();
    try {
      const res = await fetch(`${baseUrl}/api/match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume: 'Python3.11 and Django',
          jd: 'Required: Python and Django',
        }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.matchPercent, 100);
      assert.equal(body.analysisId, '507f1f77bcf86cd799439011');
    } finally {
      server.close();
    }
  });
  it('returns 400 for invalid or missing resume/jd payloads', async () => {
    const { server, baseUrl } = await startTestServer();
    try {
      const badPayloads = [
        {},
        { resume: 'React developer' },
        { jd: 'Need React' },
        { resume: '   ', jd: 'Need React' },
        { resume: 'React developer', jd: '' },
        { resume: 123, jd: 'Need React' },
        ['not', 'an', 'object'],
      ];
      for (const payload of badPayloads) {
        const res = await fetch(`${baseUrl}/api/match`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        assert.equal(res.status, 400);
        const data = await res.json();
        assert.ok(typeof data.error === 'string' && data.error.length > 0);
      }
      // Also verify malformed JSON returns 400
      const malformedRes = await fetch(`${baseUrl}/api/match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{bad json',
      });
      assert.equal(malformedRes.status, 400);
    } finally {
      server.close();
    }
  });
});