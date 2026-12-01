import { useState } from 'react';
import './App.css';
import { USE_MOCK, MOCK_RESULT } from './mock';
import { DEMO_RESUME, DEMO_JOB_DESCRIPTION } from './demo';
import InputPanel from './components/InputPanel';
import ResultPanel from './components/ResultPanel';

export default function App() {
  const [resumeText, setResumeText] = useState('');
  const [jobText, setJobText] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isDisabled = !resumeText.trim() || !jobText.trim() || loading;

  function handleLoadDemo() {
    setResumeText(DEMO_RESUME);
    setJobText(DEMO_JOB_DESCRIPTION);
    setError('');
  }

  async function handleAnalyze(event) {
    event.preventDefault();
    if (isDisabled) return;

    setLoading(true);
    setError('');

    try {
      let data;

      if (USE_MOCK) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        data = MOCK_RESULT;
      } else {
        const response = await fetch('/api/match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resumeText, jobText }),
        });

        if (!response.ok) {
          let message = `Request failed with status ${response.status}`;
          try {
            const errBody = await response.json();
            if (errBody?.error || errBody?.message) {
              message = errBody.error || errBody.message;
            }
          } catch {
            // Keep default HTTP error message when response body is not JSON
          }
          throw new Error(message);
        }

        data = await response.json();
      }

      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err?.message || 'Failed to analyze resume and job description.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>Resume-Job Match Checker</h1>
        <p className="app-subtitle">
          Compare your resume against a job description to see matched skills,
          gaps, and prioritized suggestions.
        </p>
      </header>

      <InputPanel
        resumeText={resumeText}
        jobText={jobText}
        onResumeChange={setResumeText}
        onJobChange={setJobText}
        onAnalyze={handleAnalyze}
        onLoadDemo={handleLoadDemo}
        loading={loading}
        isDisabled={isDisabled}
      />

      {error && (
        <div className="error-banner" role="alert">
          <strong>Error:</strong>
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <section className="loading-card" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <p>Analyzing resume against job description...</p>
        </section>
      )}

      {!loading && <ResultPanel result={result} />}
    </main>
  );
}
