import { Link } from 'react-router-dom';
import { TRAINING_QA } from '../lib/knowledge';

/** Most-asked questions, drawn from the 44 verified training Q&As. */
const FEATURED_IDS = ['Q2', 'Q9', 'Q5', 'Q30', 'Q31', 'Q32', 'Q33', 'Q34', 'Q13', 'Q26', 'Q35', 'Q39'];

export default function FaqPage() {
  const featured = FEATURED_IDS.map((id) => TRAINING_QA.find((q) => q.id === id)).filter(
    (q): q is NonNullable<typeof q> => Boolean(q)
  );

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>❓ Bijli Bill — FAQs</h1>
        <p>
          Logon ke zehen mein aane wale sawal, researched jawab ke saath. Har jawab verified
          source se hai — andaza nahi.
        </p>
      </div>

      <section className="bb-form-stack">
        {featured.map((qa) => (
          <details key={qa.id} className="bb-card bb-faq-item">
            <summary className="bb-faq-q">
              <span>
                {qa.question} <span className="bb-source-badge">{qa.id}</span>
              </span>
            </summary>
            <p className="bb-qa-answer">{qa.answer}</p>
            <small>
              Source: {qa.source} · Poora context: <Link to="/ask">Ask the Crew →</Link>
            </small>
          </details>
        ))}
      </section>

      <section className="bb-card">
        <h2>Apna sawal nahi mila?</h2>
        <p>
          Poore {TRAINING_QA.length} verified Q&As aur 6 real WAPDA call scenarios{' '}
          <Link to="/ask">Ask the Crew</Link> par hain — ya{' '}
          <Link to="/agent">agent se seedha poochhein</Link>.
        </p>
        <div className="bb-action-bar">
          <Link to="/agent" className="bb-btn bb-btn-primary bb-btn-sm">
            Agent se poochhein
          </Link>
          <Link to="/feedback" className="bb-btn bb-btn-outline bb-btn-sm">
            Sawal bhejein (Feedback)
          </Link>
        </div>
      </section>
    </div>
  );
}
