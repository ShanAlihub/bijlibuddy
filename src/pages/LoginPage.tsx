import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { GoogleGLogo, IconLock } from '../components/Icons';
import { useAuth } from '../lib/AuthContext';
import { loginWithEmailPassword } from '../lib/store';

export default function LoginPage() {
  const { session, setSession } = useAuth();
  const navigate = useNavigate();
  const emailRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [googleNotice, setGoogleNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (session) {
    return <Navigate to={session.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNeedsAdminSetup(false);
    setSubmitting(true);
    try {
      const res = await loginWithEmailPassword(email, password);
      if (!res.ok || !res.session) {
        setError(res.message);
        setNeedsAdminSetup(Boolean(res.needsAdminSetup));
        return;
      }
      setSession(res.session);
      navigate(res.session.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = () => {
    setGoogleNotice(true);
    emailRef.current?.focus();
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-auth-shell">
        <div className="bb-page-header" style={{ textAlign: 'center', alignItems: 'center' }}>
          <h1>
            <IconLock size={22} />
            <span>Sign in to BijliBuddy</span>
          </h1>
          <p>Access your saved bills, reminders, and dashboard.</p>
        </div>

        <div className="bb-card bb-form-stack">
          <button type="button" className="bb-btn bb-btn-google" onClick={handleGoogleClick}>
            <GoogleGLogo size={18} />
            <span>Continue with Google</span>
          </button>

          {googleNotice && (
            <div className="bb-alert bb-alert-teal" role="status">
              Google Sign-In is coming soon in a server-backed release. This app stores accounts
              locally in your browser (SHA-256 hashed) — please sign in with email &amp; password
              below.
            </div>
          )}

          <div className="bb-auth-divider">or sign in with email</div>

          <form onSubmit={(e) => void handleSubmit(e)} className="bb-form-stack">
            {error && (
              <div className="bb-alert bb-alert-danger" role="alert">
                {error}
                {needsAdminSetup && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <Link to="/admin" className="bb-btn bb-btn-outline bb-btn-sm">
                      Go to first-run setup
                    </Link>
                  </div>
                )}
              </div>
            )}

            <label className="bb-field">
              <span>Email</span>
              <input
                ref={emailRef}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="bb-input"
              />
            </label>

            <label className="bb-field">
              <span>Password</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="bb-input"
              />
            </label>

            <button type="submit" disabled={submitting} className="bb-btn bb-btn-primary bb-btn-full">
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>

        <p className="bb-auth-switch">
          New to BijliBuddy? <Link to="/signup">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
