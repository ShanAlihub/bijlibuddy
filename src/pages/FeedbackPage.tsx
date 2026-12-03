import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { submitPublicFeedback } from '../lib/store';

const CATEGORIES = [
  'Bill result wrong / ghalat hisab',
  'Feature request',
  'Bug / page nahi khul raha',
  'Agent ka jawab',
  'General feedback',
];

export default function FeedbackPage() {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = submitPublicFeedback({ name, category, message });
    setStatus({ ok: res.ok, text: res.message });
    if (res.ok) {
      setName('');
      setMessage('');
    }
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>💬 Feedback</h1>
        <p>
          Kya theek nahi laga? Kya aur chahiye? Aap ki baat seedha admin tak pohanchti hai —
          admin Feedback Inbox mein parhta hai.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bb-card bb-form-stack">
        {status && (
          <div className={`bb-alert ${status.ok ? 'bb-alert-green' : 'bb-alert-danger'}`}>
            {status.text}
          </div>
        )}
        <div className="bb-form-grid">
          <label className="bb-field">
            <span>Name (optional)</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aap ka naam"
              className="bb-input"
            />
          </label>
          <label className="bb-field">
            <span>Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="bb-input"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="bb-field">
          <span>Message</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Apni baat likhein…"
            rows={5}
            className="bb-input"
            required
          />
        </label>
        <div>
          <button type="submit" className="bb-btn bb-btn-primary">
            Feedback Bhejein
          </button>
        </div>
        <p className="bb-info-note">
          Aap ka message is browser mein save hota hai aur admin panel mein dikhta hai. Koi
          account ya email zaroori nahi.
        </p>
      </form>

      <section className="bb-card">
        <h2>Seedha raabta</h2>
        <ul>
          <li>
            Email: <strong>support@bijlibuddy.pk</strong>
          </li>
          <li>
            DISCO Helpline: <strong>118</strong> (SMS 8118)
          </li>
          <li>
            NEPRA Consumer Affairs: <strong>051-9207200</strong>
          </li>
          <li>
            <Link to="/contact">Contact page →</Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
