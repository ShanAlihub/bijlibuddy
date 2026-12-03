import { NavLink } from 'react-router-dom';
import { useLanguage } from '../lib/LanguageContext';
import type { LaunchLanguage } from '../lib/i18n';

export function CircleLightningLogo({ size = 38 }: { size?: number }) {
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

const LANG_OPTIONS: { code: LaunchLanguage; short: string }[] = [
  { code: 'ur', short: 'اردو' },
  { code: 'ro', short: 'Roman' },
  { code: 'pa', short: 'پنجابی' },
  { code: 'pa-ro', short: 'Punjabi' },
  { code: 'en', short: 'English' },
];

export default function Navbar() {
  const { lang, pack, setLang, bigText, toggleBigText } = useLanguage();

  return (
    <header className="bb-header">
      <div className="bb-header-inner">
        <NavLink to="/" className="bb-brand">
          <CircleLightningLogo size={38} />
          <div>
            <span className="bb-brand-name">BijliBuddy</span>
            <span className="bb-brand-tag">{pack.home.tagline}</span>
          </div>
        </NavLink>

        <nav className="bb-nav" aria-label="Main navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `bb-nav-link ${isActive ? 'is-active' : ''}`}
          >
            🏠 {pack.nav.home}
          </NavLink>
          <NavLink
            to="/upload"
            className={({ isActive }) => `bb-nav-link ${isActive ? 'is-active' : ''}`}
          >
            ⚡ {pack.nav.checkBill}
          </NavLink>
          <NavLink
            to="/guardian"
            className={({ isActive }) => `bb-nav-link ${isActive ? 'is-active' : ''}`}
          >
            🛡️ {pack.nav.guardian}
          </NavLink>
          <NavLink
            to="/bills"
            className={({ isActive }) => `bb-nav-link ${isActive ? 'is-active' : ''}`}
          >
            📊 {pack.nav.bills}
          </NavLink>
          <NavLink
            to="/solar"
            className={({ isActive }) => `bb-nav-link ${isActive ? 'is-active' : ''}`}
          >
            ☀️ {pack.nav.solar}
          </NavLink>
          <NavLink
            to="/complaints"
            className={({ isActive }) => `bb-nav-link ${isActive ? 'is-active' : ''}`}
          >
            📮 {pack.nav.complaints}
          </NavLink>
          <NavLink
            to="/ask"
            className={({ isActive }) => `bb-nav-link ${isActive ? 'is-active' : ''}`}
          >
            💬 {pack.nav.askCrew}
          </NavLink>
        </nav>

        <div className="bb-controls-row">
          <div className="bb-lang-group" role="group" aria-label="Language switcher">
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
            title={pack.nav.bigText}
          >
            A+ {pack.nav.bigText}
          </button>
        </div>
      </div>

      <div className="bb-phase2-strip">
        <span>{pack.nav.phase2Note}</span>
        <span className="bb-phase2-chips" aria-label="Phase 2 languages coming soon">
          <button type="button" disabled className="bb-soon-pill">
            سرائیکی (Soon)
          </button>
          <button type="button" disabled className="bb-soon-pill">
            سنڌي (Soon)
          </button>
          <button type="button" disabled className="bb-soon-pill">
            پښتو (Soon)
          </button>
          <button type="button" disabled className="bb-soon-pill">
            بلوچی (Soon)
          </button>
        </span>
      </div>
    </header>
  );
}
