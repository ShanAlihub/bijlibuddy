import { useState } from 'react';
import { Link } from 'react-router-dom';
import { loadStore, saveStore, type ComplaintRecord } from '../lib/store';

export default function ComplaintsPage() {
  const [store, setStore] = useState(() => loadStore());

  const updateStatus = (
    id: string,
    status: ComplaintRecord['status'],
    stage: ComplaintRecord['escalationStage']
  ) => {
    const next = {
      ...store,
      complaints: store.complaints.map((c) =>
        c.id === id
          ? { ...c, status, escalationStage: stage, updatedAt: new Date().toISOString() }
          : c
      ),
    };
    saveStore(next);
    setStore(next);
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>📮 Complaint Tracker</h1>
        <p>
          Track filed bill disputes from 118 / CCMS through SDO → XEN → NEPRA (051-9207200).
        </p>
      </div>

      {store.complaints.length === 0 ? (
        <section className="bb-card bb-form-stack">
          <h2>No complaints filed yet</h2>
          <p>
            When BijliBuddy&apos;s Detective Agent flags a dispute-eligible problem (e.g., estimated reading &quot;E&quot; or &gt;30-day cycle), clicking{' '}
            <strong>Shikayat Letter Banao</strong> on the Result screen generates a PDF and logs it here automatically.
          </p>
          <div className="bb-alert bb-alert-amber">
            <strong>Escalation Ladder (TRAINING-QA Q39):</strong>
            <ol style={{ margin: '0.4rem 0 0', paddingInlineStart: '1.2rem' }}>
              <li><strong>118 / CCMS (ccms.pitc.com.pk):</strong> File &amp; ALWAYS save your complaint number.</li>
              <li><strong>SDO (Sub-Division Office):</strong> Written application + dated meter photo + CNIC + 5–6 bills. Revised estimated bill due within 15 working days.</li>
              <li><strong>XEN / Head Q&amp;A:</strong> Email <strong>QACCMS@PITC.COM.PK</strong> if unresolved.</li>
              <li><strong>NEPRA Consumer Affairs:</strong> Call <strong>051-9207200</strong> (nepra.org.pk) within 1 year of the billing error.</li>
            </ol>
          </div>
          <Link to="/result/sample-bill-c" className="bb-btn bb-btn-primary">
            ⚡ Try Sample C (Estimated + 35-Day Bill) to File a Demo Complaint
          </Link>
        </section>
      ) : (
        <section className="bb-qa-grid">
          {store.complaints.map((cmp) => (
            <article key={cmp.id} className="bb-card bb-form-stack">
              <div className="bb-sample-top">
                <span className="bb-source-badge">#{cmp.complaintNumber}</span>
                <span className="bb-source-badge">Channel: {cmp.channel}</span>
                <span className="bb-source-badge">Stage: {cmp.escalationStage}</span>
              </div>
              <p>{cmp.nextStep}</p>
              <div className="bb-form-grid">
                <label className="bb-field">
                  <span>Status</span>
                  <select
                    value={cmp.status}
                    onChange={(e) =>
                      updateStatus(
                        cmp.id,
                        e.target.value as ComplaintRecord['status'],
                        cmp.escalationStage
                      )
                    }
                    className="bb-input"
                  >
                    <option value="filed">Filed</option>
                    <option value="acknowledged">Acknowledged</option>
                    <option value="in_review">In Progress (15d Review)</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </label>

                <label className="bb-field">
                  <span>Escalation Stage</span>
                  <select
                    value={cmp.escalationStage}
                    onChange={(e) =>
                      updateStatus(
                        cmp.id,
                        cmp.status,
                        e.target.value as ComplaintRecord['escalationStage']
                      )
                    }
                    className="bb-input"
                  >
                    <option value="118">118 / CCMS</option>
                    <option value="SDO">SDO Office</option>
                    <option value="XEN">XEN / QACCMS@PITC.COM.PK</option>
                    <option value="NEPRA">NEPRA (051-9207200)</option>
                  </select>
                </label>
              </div>
              <small>
                Filed: {cmp.createdAt.slice(0, 10)} · Updated: {cmp.updatedAt.slice(0, 10)} · Bill:{' '}
                <Link to={`/result/${cmp.billId}`}>{cmp.billId}</Link>
              </small>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
