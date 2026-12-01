export default function InputPanel({
  resumeText,
  jobText,
  onResumeChange,
  onJobChange,
  onAnalyze,
  onLoadDemo,
  loading,
  isDisabled,
}) {
  return (
    <form className="analyzer-form" onSubmit={onAnalyze}>
      <div className="inputs-grid">
        <div className="input-group">
          <div className="input-label-row">
            <label className="input-label" htmlFor="resume-textarea">
              Resume
            </label>
            <span className="char-count">{resumeText.length} chars</span>
          </div>
          <textarea
            id="resume-textarea"
            className="text-input"
            placeholder="Paste your resume text here..."
            value={resumeText}
            onChange={(e) => onResumeChange(e.target.value)}
          />
        </div>

        <div className="input-group">
          <div className="input-label-row">
            <label className="input-label" htmlFor="jd-textarea">
              Job Description
            </label>
            <span className="char-count">{jobText.length} chars</span>
          </div>
          <textarea
            id="jd-textarea"
            className="text-input"
            placeholder="Paste the job description here..."
            value={jobText}
            onChange={(e) => onJobChange(e.target.value)}
          />
        </div>
      </div>

      <div className="actions-row">
        {onLoadDemo && (
          <button
            type="button"
            className="demo-btn"
            onClick={onLoadDemo}
            disabled={loading}
          >
            Load Demo
          </button>
        )}
        <button
          type="submit"
          className="analyze-btn"
          disabled={isDisabled}
          aria-busy={loading}
        >
          {loading && <span className="spinner spinner-sm" aria-hidden="true" />}
          {loading ? 'Analyzing...' : 'Analyze'}
        </button>
      </div>
    </form>
  );
}
