import { useState, type FormEvent } from 'react';
import { useLanguage } from '../lib/LanguageContext';
import { recordCrewQuestion } from '../lib/store';
import {
  TRAINING_QA,
  WAPDA_SCENARIOS,
  searchKnowledgeBase,
  type KnowledgeSearchResult,
} from '../lib/knowledge';

const QUICK_CHIPS = [
  '301 units ka bill 300 se zyada kyun?',
  'Protected 200 vs 201 units cliff',
  'PTV fee aur electricity duty ab bhi lagti hai?',
  'Bill zyada hai — kya qist karwa sakta hoon?',
  'Solar lagwa loon to bill ZERO ho jaye ga?',
  '118 par complaint ki, jawab nahi — ab kya karoon?',
];

export default function AskPage() {
  const { pack } = useLanguage();
  const [query, setQuery] = useState<string>('');
  const [result, setResult] = useState<KnowledgeSearchResult>(() => searchKnowledgeBase(''));

  const runSearch = (text: string) => {
    setQuery(text);
    setResult(searchKnowledgeBase(text));
    recordCrewQuestion(text);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setResult(searchKnowledgeBase(query));
    recordCrewQuestion(query);
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>💬 {pack.ask.title}</h1>
        <p>{pack.ask.subtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="bb-card bb-ask-form">
        <div className="bb-ask-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pack.ask.placeholder}
            className="bb-input"
          />
          <button type="submit" className="bb-btn bb-btn-primary">
            🔍 {pack.ask.askBtn}
          </button>
        </div>

        <div className="bb-chips-wrap" aria-label={pack.ask.quickTopics}>
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              className="bb-chip-btn"
              onClick={() => runSearch(chip)}
            >
              {chip}
            </button>
          ))}
        </div>
      </form>

      {query.trim() && !result.matched && (
        <section className="bb-card bb-alert-amber">
          <h2>🤔 {result.fallbackMessage ?? pack.ask.noMatch}</h2>
          <p>{pack.ask.closestTopics}</p>
        </section>
      )}

      {result.topMatch && (
        <section className="bb-card bb-qa-featured">
          <div className="bb-qa-meta">
            <span className="bb-source-badge">
              {result.topMatch.id} · {result.topMatch.topic}
            </span>
          </div>
          <h2>{result.topMatch.question}</h2>
          <p className="bb-qa-answer">{result.topMatch.answer}</p>
          <div className="bb-qa-footer">
            <div>
              <strong>⚠️ {pack.ask.trapLabel}:</strong> {result.topMatch.trap}
            </div>
            <div>
              <strong>📚 {pack.ask.sourceLabel}:</strong> {result.topMatch.source}
            </div>
          </div>
        </section>
      )}

      {result.related.length > 0 && (
        <section className="bb-section">
          <h2 className="bb-section-title">
            {result.matched ? 'Related Verified Answers' : pack.ask.quickTopics}
          </h2>
          <div className="bb-qa-grid">
            {result.related.map((qa) => (
              <article key={qa.id} className="bb-card bb-qa-mini">
                <span className="bb-source-badge">
                  {qa.id} · {qa.topic}
                </span>
                <h3>{qa.question}</h3>
                <p>{qa.answer}</p>
                <small>
                  {pack.ask.sourceLabel}: {qa.source}
                </small>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="bb-card">
        <details className="bb-details-card" style={{ border: 0, padding: 0 }}>
          <summary className="bb-all-qa-summary">
            6 Real WAPDA Call Scenarios
          </summary>
          <div className="bb-qa-grid bb-mt">
            {(result.scenarios.length > 0 ? result.scenarios : WAPDA_SCENARIOS).map((sc) => (
              <article key={sc.id} className="bb-qa-border bb-scenario-card">
                <h3>{sc.title}</h3>
                <p className="bb-caller-quote">“{sc.caller}”</p>
                <ul>
                  {sc.mustDo.map((step) => (
                    <li key={step}>✓ {step}</li>
                  ))}
                </ul>
                <div className="bb-must-not">
                  <strong>Avoid saying:</strong> {sc.mustNotSay}
                </div>
                <small>
                  <strong>Outcome:</strong> {sc.outcome}
                </small>
              </article>
            ))}
          </div>
        </details>
      </section>

      <section className="bb-card">
        <details>
          <summary className="bb-all-qa-summary">
            📖 Browse all {TRAINING_QA.length} verified training Q&amp;As
          </summary>
          <div className="bb-qa-grid bb-mt">
            {TRAINING_QA.map((qa) => (
              <article key={qa.id} className="bb-qa-mini bb-qa-border">
                <span className="bb-source-badge">
                  {qa.id} · {qa.topic}
                </span>
                <h4>{qa.question}</h4>
                <p>{qa.answer}</p>
              </article>
            ))}
          </div>
        </details>
      </section>
    </div>
  );
}
