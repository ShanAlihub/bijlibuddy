import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { GoogleGLogo, IconUser } from '../components/Icons';
import { useAuth } from '../lib/AuthContext';
import { registerUserAccount } from '../lib/store';

export default function SignupPage() {
  const { session, setSession } = useAuth();
  const navigate = useNavigate();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [googleNotice, setGoogleNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (session) {
    return <Navigate to={session.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await registerUserAccount(name, email, password);
      if (!res.ok || !res.session) {
        setError(res.message);
        return;
      }
      setSession(res.session);
      navigate('/dashboard', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = () => {
    setGoogleNotice(true);
    nameRef.current?.focus();
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-auth-shell">
        <div className="bb-page-header" style={{ textAlign: 'center', alignItems: 'center' }}>
          <h1>
            <IconUser size={22} />
            <span>Create your account</span>
          </h1>
          <p>Save bills, track your 200-unit streak, and manage reminders locally.</p>
        </div>

        <div className="bb-card bb-form-stack">
          <button type="button" className="bb-btn bb-btn-google" onClick={handleGoogleClick}>
            <GoogleGLogo size={18} />
            <span>Sign up with Google</span>
          </button>

          {googleNotice && (
            <div className="bb-alert bb-alert-teal" role="status">
              Google Sign-Up is coming soon in a server-backed release. Create your local account
              with email &amp; password below — your password is SHA-256 hashed in this browser.
            </div>
          )}

          <div className="bb-auth-divider">or sign up with email</div>

          <form onSubmit={(e) => void handleSubmit(e)} className="bb-form-stack">
            {error && (
              <div className="bb-alert bb-alert-danger" role="alert">
                {error}
              </div>
            )}

            <label className="bb-field">
              <span>Full Name</span>
              <input
                ref={nameRef}
                type="text"
                required
                minLength={2}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ayesha Khan"
                className="bb-input"
              />
            </label>

            <label className="bb-field">
              <span>Email</span>
              <input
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
              <span>Password (min 8 characters)</span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="bb-input"
              />
            </label>

            <label className="bb-field">
              <span>Confirm Password</span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="bb-input"
              />
            </label>

            <button type="submit" disabled={submitting} className="bb-btn bb-btn-primary bb-btn-full">
              {submitting ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        </div>

        <p className="bb-auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
