# Resume-Job Match Checker

Compares a resume against a job description to compute a weighted match percentage, list matched and missing skills, and return prioritized suggestions.

## How to Run

- **Server** (`http://localhost:5000`): in `server/`, run `npm install` then `npm start`
- **Client** (Vite dev server proxying `/api` to the server): in `client/`, run `npm install` then `npm run dev`

## API Contract: `POST /api/match`

- **Request** (`application/json`): `{ "resumeText": "...", "jobText": "..." }`
- **Response `200 OK`**:
  ```json
  {
    "matchPercentage": 62,
    "matched": [{ "skill": "javascript", "importance": 9 }],
    "missing": [{ "skill": "docker", "importance": 8, "priority": 1 }],
    "suggestions": ["Add Docker first: appears 4 times in the JD"]
  }
  ```
- **Response `400 Bad Request`**: `{ "error": "..." }` when `resumeText` or `jobText` is missing or empty.

## Approach

Uses a deterministic skills dictionary (`server/data/skills.json`) mapping canonical skill names to aliases, categories, and weights. Skills extracted from the resume and job description are scored with weighted importance to calculate the match percentage and prioritize missing skills.

## Edge Cases Handled

- **Aliases**: Maps variants such as `JS` vs `JavaScript`, `Node.js` vs `NodeJS`, and `ReactJS` vs `react.js` to canonical names.
- **Versions & letter case**: Normalizes letter case (`PYTHON`, `Python`) and handles version suffixes (`React 18`, `python3`, `Python 3.11`).
- **Special characters**: Matches symbols like `C++` and `C#` accurately without word-boundary corruption.
- **Empty input**: Rejects empty or whitespace-only inputs with HTTP `400`.
- **No skills found**: Returns a `0%` match when the job description contains no recognized skills.
