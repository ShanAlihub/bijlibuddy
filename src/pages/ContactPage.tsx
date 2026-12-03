import { useState, type FormEvent } from 'react';
import { submitPublicFeedback } from '../lib/store';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = submitPublicFeedback({ name, category: 'Contact message', message });
    setStatus({ ok: res.ok, text: res.message });
    if (res.ok) {
      setName('');
      setMessage('');
    }
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>📞 Contact</h1>
        <p>Hum se raabta karein — ya bijli se mutaliq helplines seedha yahin se.</p>
      </div>

      <div className="bb-qa-grid">
        <article className="bb-card bb-form-stack">
          <h2>BijliBuddy Team</h2>
          <p style={{ margin: 0 }}>
            Email: <strong>support@bijlibuddy.pk</strong>
          </p>
          <p style={{ margin: 0 }}>Lahore, Pakistan · GDG Live Pakistan buildathon project</p>
          <p style={{ margin: 0 }}>
            Feedback ya feature request ke liye <strong>Feedback page</strong> bhi hai.
          </p>
        </article>

        <article className="bb-card bb-form-stack">
          <h2>Official Helplines</h2>
          <p style={{ margin: 0 }}>
            DISCO Helpline: <strong>118</strong> (SMS <strong>8118</strong>)
          </p>
          <p style={{ margin: 0 }}>
            NEPRA Consumer Affairs: <strong>051-9207200</strong>
          </p>
          <p style={{ margin: 0 }}>
            CCMS Portal:{' '}
            <a href="https://ccms.pitc.com.pk" target="_blank" rel="noopener noreferrer">
              ccms.pitc.com.pk
            </a>
          </p>
          <p style={{ margin: 0 }}>
            Unresolved complaint: <strong>QACCMS@PITC.COM.PK</strong>
          </p>
        </article>
      </div>

      <form onSubmit={handleSubmit} className="bb-card bb-form-stack">
        <h2>Message bhejein</h2>
        {status && (
          <div className={`bb-alert ${status.ok ? 'bb-alert-green' : 'bb-alert-danger'}`}>
            {status.text}
          </div>
        )}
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
          <span>Message</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Apna message likhein…"
            rows={5}
            className="bb-input"
            required
          />
        </label>
        <div>
          <button type="submit" className="bb-btn bb-btn-primary">
            Message Bhejein
          </button>
        </div>
      </form>
    </div>
  );
}
