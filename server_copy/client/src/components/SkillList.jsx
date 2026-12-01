export default function SkillList({ title, skills = [], variant = 'matched', emptyMessage }) {
  const items =
    variant === 'missing'
      ? [...skills].sort(
          (a, b) => (a.priority ?? Infinity) - (b.priority ?? Infinity)
        )
      : skills;

  const fallbackEmpty =
    emptyMessage ||
    (variant === 'missing'
      ? 'No missing skills — great coverage!'
      : 'No matched skills found.');

  return (
    <div className="result-card">
      <h2 className="card-title">
        <span>{title}</span>
        <span className="card-count">{items.length}</span>
      </h2>

      {items.length > 0 ? (
        variant === 'missing' ? (
          <ol className="missing-list">
            {items.map((item, idx) => {
              const rank = item.priority ?? idx + 1;
              return (
                <li
                  className="missing-item"
                  key={`${item.skill}-${rank}-${idx}`}
                >
                  <span className="missing-rank">#{rank}</span>
                  <span>{item.skill}</span>
                  {item.importance != null && (
                    <span className="missing-importance">
                      (importance {item.importance})
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="chips-list">
            {items.map((item, idx) => (
              <span className="skill-chip" key={`${item.skill}-${idx}`}>
                <span>{item.skill}</span>
                {item.importance != null && (
                  <span className="chip-importance">
                    importance {item.importance}
                  </span>
                )}
              </span>
            ))}
          </div>
        )
      ) : (
        <p className="empty-note">{fallbackEmpty}</p>
      )}
    </div>
  );
}
