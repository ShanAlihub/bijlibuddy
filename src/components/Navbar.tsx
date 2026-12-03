import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import type { LaunchLanguage } from '../lib/i18n';
import { IconClose, IconGlobe, IconLogOut, IconMenu, IconUser } from './Icons';

export function CircleLightningLogo({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="bb-logo-svg"
    >
      <defs>
        <linearGradient id="bbHeroGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f5132" />
          <stop offset="55%" stopColor="#0d9488" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22" fill="url(#bbHeroGrad)" stroke="#fef3c7" strokeWidth="2.5" />
      <path
        d="M27.5 10L15 26.5H23.5L20.5 38L33 21.5H24.5L27.5 10Z"
        fill="#fef08a"
        stroke="#ffffff"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const LANG_OPTIONS: { code: LaunchLanguage; short: string; full: string }[] = [
  { code: 'ur', short: 'اردو', full: 'اردو (Urdu)' },
  { code: 'ro', short: 'Roman', full: 'Roman Urdu' },
  { code: 'pa', short: 'پنجابی', full: 'پنجابی (Shahmukhi)' },
  { code: 'pa-ro', short: 'Punjabi', full: 'Punjabi (Roman)' },
  { code: 'en', short: 'EN', full: 'English' },
];

export default function Navbar() {
  const { lang, pack, setLang, bigText, toggleBigText } = useLanguage();
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navItems = [
    { to: '/', label: pack.nav.home, end: true },
    { to: '/upload', label: pack.nav.checkBill },
    { to: '/guardian', label: pack.nav.guardian },
    { to: '/solar', label: pack.nav.solar },
    { to: '/tools', label: 'Tools' },
    { to: '/calculators', label: 'Calculators' },
    { to: '/ask', label: pack.nav.askCrew },
    { to: '/faq', label: 'FAQ' },
    { to: '/blog', label: 'Blog' },
  ];

  if (session?.role === 'user') {
    navItems.push({ to: '/dashboard', label: 'Dashboard' });
  } else if (session?.role === 'admin') {
    navItems.push({ to: '/admin', label: pack.nav.admin });
  }

  const currentLangShort = LANG_OPTIONS.find((o) => o.code === lang)?.short ?? 'Roman';

  return (
    <>
      <header className="bb-header">
        <div className="bb-header-inner">
          <NavLink to="/" className="bb-brand" onClick={() => setMobileOpen(false)}>
            <CircleLightningLogo size={36} />
            <div className="bb-brand-copy">
              <span className="bb-brand-name">BijliBuddy</span>
              <span className="bb-brand-tag">{pack.home.tagline}</span>
            </div>
          </NavLink>

          <nav className="bb-nav-desktop" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `bb-nav-link ${isActive ? 'is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="bb-header-actions">
            <div className="bb-lang-popover-wrap">
              <button
                type="button"
                className="bb-icon-pill"
                aria-expanded={langMenuOpen}
                aria-label="Language & accessibility settings"
                onClick={() => setLangMenuOpen((v) => !v)}
              >
                <IconGlobe size={16} />
                <span>{currentLangShort}</span>
              </button>

              {langMenuOpen && (
                <>
                  <div
                    className="bb-popover-backdrop"
                    onClick={() => setLangMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="bb-lang-popover" role="dialog" aria-label="Language options">
                    <div className="bb-popover-label">Language</div>
                    <div className="bb-popover-langs">
                      {LANG_OPTIONS.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => {
                            setLang(opt.code);
                            setLangMenuOpen(false);
                          }}
                          className={`bb-popover-lang-btn ${lang === opt.code ? 'is-active' : ''}`}
                        >
                          {opt.full}
                        </button>
                      ))}
                    </div>
                    <div className="bb-popover-divider" />
                    <button
                      type="button"
                      onClick={toggleBigText}
                      aria-pressed={bigText}
                      className={`bb-popover-a11y ${bigText ? 'is-active' : ''}`}
                    >
                      <span>A+ {pack.nav.bigText}</span>
                      <span>{bigText ? 'ON' : 'OFF'}</span>
                    </button>
                    <div className="bb-popover-soon">
                      Soon: سرائیکی · سنڌي · پښتو · بلوچی
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="bb-auth-desktop">
              {session ? (
                <>
                  <Link
                    to={session.role === 'admin' ? '/admin' : '/dashboard'}
                    className="bb-nav-user-pill"
                  >
                    <IconUser size={15} />
                    <span>{session.role === 'admin' ? 'Admin' : session.name.split(' ')[0]}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="bb-btn-ghost"
                    aria-label="Sign out"
                  >
                    <IconLogOut size={16} />
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="bb-nav-link">
                    Sign in
                  </Link>
                  <Link to="/signup" className="bb-btn bb-btn-primary bb-btn-sm">
                    Sign up
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              className="bb-mobile-menu-btn"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? <IconClose size={22} /> : <IconMenu size={22} />}
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <>
          <div
            className="bb-drawer-backdrop"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="bb-mobile-drawer" aria-label="Mobile navigation">
            <div className="bb-mobile-drawer-head">
              <div className="bb-brand">
                <CircleLightningLogo size={32} />
                <span className="bb-brand-name">BijliBuddy</span>
              </div>
              <button
                type="button"
                className="bb-mobile-menu-btn"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
              >
                <IconClose size={22} />
              </button>
            </div>

            <nav className="bb-mobile-nav-list">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) => `bb-mobile-nav-link ${isActive ? 'is-active' : ''}`}
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to="/bills"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `bb-mobile-nav-link ${isActive ? 'is-active' : ''}`}
              >
                {pack.nav.bills}
              </NavLink>
              <NavLink
                to="/complaints"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `bb-mobile-nav-link ${isActive ? 'is-active' : ''}`}
              >
                {pack.nav.complaints}
              </NavLink>
              <NavLink
                to="/agent"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `bb-mobile-nav-link ${isActive ? 'is-active' : ''}`}
              >
                Agent
              </NavLink>
              <NavLink
                to="/how-to-use"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `bb-mobile-nav-link ${isActive ? 'is-active' : ''}`}
              >
                How to Use
              </NavLink>
              <NavLink
                to="/feedback"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `bb-mobile-nav-link ${isActive ? 'is-active' : ''}`}
              >
                Feedback
              </NavLink>
              <NavLink
                to="/contact"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `bb-mobile-nav-link ${isActive ? 'is-active' : ''}`}
              >
                Contact
              </NavLink>
            </nav>

            <div className="bb-mobile-drawer-section">
              <div className="bb-popover-label">Language</div>
              <div className="bb-lang-group">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code)}
                    className={`bb-lang-btn ${lang === opt.code ? 'is-active' : ''}`}
                  >
                    {opt.short}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={toggleBigText}
                aria-pressed={bigText}
                className={`bb-a11y-btn ${bigText ? 'is-active' : ''}`}
                style={{ width: '100%' }}
              >
                A+ {pack.nav.bigText} ({bigText ? 'On' : 'Off'})
              </button>
            </div>

            <div className="bb-mobile-drawer-auth">
              {session ? (
                <>
                  <Link
                    to={session.role === 'admin' ? '/admin' : '/dashboard'}
                    className="bb-btn bb-btn-primary"
                    onClick={() => setMobileOpen(false)}
                  >
                    <IconUser size={17} />
                    {session.role === 'admin' ? 'Admin Dashboard' : 'My Dashboard'}
                  </Link>
                  <button type="button" className="bb-btn bb-btn-outline" onClick={handleLogout}>
                    <IconLogOut size={17} /> Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="bb-btn bb-btn-outline"
                    onClick={() => setMobileOpen(false)}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    className="bb-btn bb-btn-primary"
                    onClick={() => setMobileOpen(false)}
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
          </aside>
        </>
      )}
    </>
  );
}
