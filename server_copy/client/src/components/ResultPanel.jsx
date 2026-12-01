import SkillList from './SkillList';

function getScoreTier(percentage) {
  if (percentage >= 70) {
    return { className: 'score-green', label: 'Strong Match' };
  }
  if (percentage >= 40) {
    return { className: 'score-orange', label: 'Moderate Match' };
  }
  return { className: 'score-red', label: 'Low Match' };
}

export default function ResultPanel({ result }) {
  if (!result) return null;

  const percentage = Math.max(
    0,
    Math.min(100, Number(result.matchPercentage) || 0)
  );
  const scoreTier = getScoreTier(percentage);

  const circleRadius = 74;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset =
    circleCircumference - (percentage / 100) * circleCircumference;

  return (
    <section className="results-section" aria-live="polite">
      <div className="results-top-grid">
        <div className={`result-card score-card ${scoreTier.className}`}>
          <h2 className="card-title">Match Score</h2>
          <div
            className="score-circle-wrap"
            role="img"
            aria-label={`Match percentage: ${percentage}%`}
          >
            <svg className="score-ring" viewBox="0 0 176 176">
              <circle
                className="score-ring-track"
                cx="88"
                cy="88"
                r={circleRadius}
              />
              <circle
                className="score-ring-fill"
                cx="88"
                cy="88"
                r={circleRadius}
                strokeDasharray={circleCircumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <div className="score-center">
              <span className="score-value">{percentage}%</span>
              <span className="score-caption">Match</span>
            </div>
          </div>
          <span className="score-badge">{scoreTier.label}</span>
        </div>

        <div className="skills-stack">
          <SkillList
            title="Matched Skills"
            skills={result.matched ?? []}
            variant="matched"
            emptyMessage="No matched skills found."
          />
          <SkillList
            title="Missing Skills"
            skills={result.missing ?? []}
            variant="missing"
            emptyMessage="No missing skills — great coverage!"
          />
        </div>
      </div>

      <div className="result-card suggestions-card">
        <h2 className="card-title">Suggestions</h2>
        {result.suggestions && result.suggestions.length > 0 ? (
          <ul className="suggestions-list">
            {result.suggestions.map((suggestion, idx) => (
              <li key={idx}>{suggestion}</li>
            ))}
          </ul>
        ) : (
          <p className="empty-note">No suggestions available.</p>
        )}
      </div>
    </section>
  );
}
