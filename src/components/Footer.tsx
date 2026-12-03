import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { CircleLightningLogo } from './Navbar';

export default function Footer() {
  const { session } = useAuth();

  return (
    <footer className="bb-footer">
      <div className="bb-footer-grid">
        <div className="bb-footer-brand">
          <div className="bb-brand">
            <CircleLightningLogo size={32} />
            <div>
              <span className="bb-brand-name">BijliBuddy</span>
              <span className="bb-brand-tag">Bill samjho, bill ghatao.</span>
            </div>
          </div>
          <p className="bb-footer-about">
            Deterministic NEPRA S.R.O. 279(I)/2026 electricity bill analyzer and 6-agent crew for
            Pakistani households. Zero LLM rupee math.
          </p>
          <p className="bb-footer-soon">
            Phase 2 languages (coming soon): سرائیکی · سنڌي · پښتو · بلوچی
          </p>
        </div>

        <div className="bb-footer-col">
          <h3>Tools</h3>
          <ul>
            <li>
              <Link to="/upload">Check My Bill</Link>
            </li>
            <li>
              <Link to="/calculators">Bill Calculators</Link>
            </li>
            <li>
              <Link to="/tools">All Tools</Link>
            </li>
            <li>
              <Link to="/guardian">Mid-Month Guardian</Link>
            </li>
            <li>
              <Link to="/bills">My Bills</Link>
            </li>
            <li>
              <Link to="/plan">Savings Plan</Link>
            </li>
            <li>
              <Link to="/solar">Solar 2026 Simulator</Link>
            </li>
            <li>
              <Link to="/complaints">Complaint Tracker</Link>
            </li>
          </ul>
        </div>

        <div className="bb-footer-col">
          <h3>Resources</h3>
          <ul>
            <li>
              <Link to="/blog">Tariff &amp; Solar Blog</Link>
            </li>
            <li>
              <Link to="/faq">FAQs</Link>
            </li>
            <li>
              <Link to="/how-to-use">How to Use</Link>
            </li>
            <li>
              <Link to="/agent">BijliBuddy Agent</Link>
            </li>
            <li>
              <Link to="/ask">Ask the Crew (44 Q&amp;As)</Link>
            </li>
            <li>
              <Link to="/sources">Verified Sources</Link>
            </li>
            <li>
              <Link to="/feedback">Feedback</Link>
            </li>
            <li>
              <Link to="/contact">Contact</Link>
            </li>
            <li>
              <Link to="/invite">Invite &amp; Pro Loop</Link>
            </li>
            {session ? (
              <li>
                <Link to={session.role === 'admin' ? '/admin' : '/dashboard'}>
                  {session.role === 'admin' ? 'Admin Dashboard' : 'My Dashboard'}
                </Link>
              </li>
            ) : (
              <>
                <li>
                  <Link to="/login">Sign in</Link>
                </li>
                <li>
                  <Link to="/signup">Sign up</Link>
                </li>
              </>
            )}
          </ul>
        </div>

        <div className="bb-footer-col">
          <h3>Contact &amp; Helplines</h3>
          <ul>
            <li>Email: support@bijlibuddy.pk</li>
            <li>DISCO Helpline: 118 (SMS 8118)</li>
            <li>NEPRA Consumer Affairs: 051-9207200</li>
            <li>
              <a href="https://ccms.pitc.com.pk" target="_blank" rel="noopener noreferrer">
                CCMS PITC Portal
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="bb-footer-bottom">
        <span>
          General education, not legal or financial advice. Your DISCO bill is the final figure.
        </span>
        <span>Built for GDG Live Pakistan · Local-first privacy</span>
      </div>
    </footer>
  );
}
