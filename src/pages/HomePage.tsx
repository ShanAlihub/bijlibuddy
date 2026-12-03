import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleLightningLogo } from '../components/Navbar';
import { useLanguage } from '../lib/LanguageContext';
import { loadStore } from '../lib/store';
import { calculateBill } from '../lib/tariff';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const LOCAL_PHOTOS = {
  solarHome: './images/solar-home.jpg',
  electricMeter: './images/electric-meter.jpg',
  sunnyRooftop: './images/sunny-rooftop.jpg',
};

export default function HomePage() {
  const { lang, pack } = useLanguage();
  const store = loadStore();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pwaNotice, setPwaNotice] = useState<string>('');

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setPwaNotice(
        choice.outcome === 'accepted'
          ? 'BijliBuddy installed as a PWA app! Works offline with local tariff cache.'
          : 'Install dismissed — you can still use every feature on the website.'
      );
      setDeferredPrompt(null);
      return;
    }
    setPwaNotice(
      'Install as app (PWA): open your browser menu (⋮ or Share) and tap "Add to Home Screen" / "Install App" — offline tariff cache is ready.'
    );
  };

  const cliff200 = calculateBill(
    { units: 200, category: 'protected', sanctionedLoadKw: 1, isFiler: true },
    store.tariff
  ).total;
  const cliff201 = calculateBill(
    { units: 201, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true },
    store.tariff
  ).total;
  const expiryCheck = calculateBill(
    { units: 300, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true },
    store.tariff
  );

  const tips = store.admin.tips;
  const dayIndex = new Date().getDate() % Math.max(1, tips.length);
  const todayTip = tips[dayIndex] ?? tips[0];
  const tipTitle =
    lang === 'ur' || lang === 'pa'
      ? todayTip?.titleUr
      : lang === 'ro' || lang === 'pa-ro'
        ? todayTip?.titleRo
        : todayTip?.titleEn;

  const activeAnnouncements = store.admin.announcements.filter((a) => a.active);

  return (
    <div className="bb-page bb-fade-in">
      {/* Tariff-as-of banner driven by live tariff table */}
      <section className="bb-tariff-asof" aria-label="Active tariff notice">
        <span>
          📌 <strong>Tariff as of {store.tariff.updatedAt}</strong> ({store.tariff.sourceLabel}, v{store.tariff.version}) — FCA Rs{' '}
          {store.tariff.fca.ratePerUnit.toFixed(4)} ({store.tariff.fca.sroRef}), QTA Rs{' '}
          {store.tariff.qta.ratePerUnit.toFixed(4)} ({store.tariff.qta.label}). December values proposed (flat FCA Rs 3.04 + QTA Rs 1.34, NEPRA hearing Dec 2) — not yet notified; an admin can update them in Local settings when notified.
        </span>
      </section>

      {expiryCheck.adjustmentWarnings.length > 0 && (
        <div className="bb-alert bb-alert-amber" role="status">
          ⏳ <strong>Adjustment Validity Notice ({expiryCheck.billMonth}):</strong>{' '}
          {expiryCheck.adjustmentWarnings.join(' · ')}
        </div>
      )}

      {activeAnnouncements.length > 0 && (
        <section className="bb-announcements" aria-label={pack.home.announcementsHeading}>
          <div className="bb-ann-label">📢 {pack.home.announcementsHeading}:</div>
          <div className="bb-ann-items">
            {activeAnnouncements.map((ann) => (
              <span key={ann.id} className="bb-ann-pill">
                <strong>{ann.title}</strong> — {ann.body}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="bb-hero">
        <div className="bb-hero-copy">
          <div className="bb-hero-badge">
            <CircleLightningLogo size={26} />
            <span>{pack.home.badge}</span>
          </div>
          <h1 className="bb-hero-title">
            {pack.home.title} — <span className="bb-tagline-accent">{pack.home.tagline}</span>
          </h1>
          <p className="bb-hero-sub">{pack.home.subtitle}</p>
          <p className="bb-honest-crew-note">
            ⚙️ <strong>Deterministic crew:</strong> every rupee comes from code, the words come from templates; v1 makes no live model call.
          </p>

          <div className="bb-hero-actions">
            <Link to="/upload" className="bb-btn bb-btn-primary">
              <span aria-hidden="true">⚡</span> {pack.home.ctaPrimary}
            </Link>
            <Link to="/upload?tab=sample" className="bb-btn bb-btn-amber">
              <span aria-hidden="true">🧪</span> {pack.home.ctaSample}
            </Link>
            <Link to="/ask" className="bb-btn bb-btn-teal">
              <span aria-hidden="true">💬</span> {pack.home.ctaAsk}
            </Link>
            <button
              type="button"
              className="bb-btn bb-btn-outline"
              onClick={() => void handleInstallPwa()}
            >
              <span aria-hidden="true">📲</span> {pack.home.ctaInstallPwa}
            </button>
            <Link to="/guardian" className="bb-btn bb-btn-outline">
              <span aria-hidden="true">🛡️</span> {pack.home.ctaGuardian}
            </Link>
            <Link to="/invite" className="bb-btn bb-btn-outline">
              <span aria-hidden="true">🤝</span> Invite &amp; Pro Loop
            </Link>
          </div>

          {pwaNotice && <div className="bb-alert bb-alert-teal">{pwaNotice}</div>}

          <p className="bb-trust-note">🔒 {pack.home.trustLine}</p>
        </div>

        <div className="bb-hero-media">
          <img
            src={LOCAL_PHOTOS.solarHome}
            alt="Residential rooftop solar installation in sunlight"
            className="bb-hero-img"
            loading="eager"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="bb-hero-stat-card">
            <span className="bb-stat-chip">200-Unit Cliff</span>
            <strong className="bb-money">
              Rs {cliff200.toLocaleString('en-PK')} → Rs {cliff201.toLocaleString('en-PK')}
            </strong>
            <small>1 extra unit breaks protected rate for 6 months ({store.tariff.updatedAt} hisab)</small>
          </div>
        </div>
      </section>

      <section className="bb-section">
        <h2 className="bb-section-title">{pack.home.howTitle}</h2>
        <div className="bb-steps-grid">
          <article className="bb-step-card">
            <img
              src={LOCAL_PHOTOS.electricMeter}
              alt="Household electric meter mounted on wall"
              className="bb-step-img"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="bb-step-body">
              <span className="bb-step-pill bb-pill-green">Reader</span>
              <h3>{pack.home.step1Title}</h3>
              <p>{pack.home.step1Desc}</p>
            </div>
          </article>

          <article className="bb-step-card">
            <div className="bb-step-icon-banner">🧮 {store.tariff.sourceLabel}</div>
            <div className="bb-step-body">
              <span className="bb-step-pill bb-pill-amber">Pakka Hisab</span>
              <h3>{pack.home.step2Title}</h3>
              <p>{pack.home.step2Desc}</p>
            </div>
          </article>

          <article className="bb-step-card">
            <img
              src={LOCAL_PHOTOS.sunnyRooftop}
              alt="Solar panels on home roof under clear sky"
              className="bb-step-img"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="bb-step-body">
              <span className="bb-step-pill bb-pill-teal">6 Parallel Agents</span>
              <h3>{pack.home.step3Title}</h3>
              <p>{pack.home.step3Desc}</p>
            </div>
          </article>
        </div>
      </section>

      {todayTip && (
        <section className="bb-tip-banner">
          <div className="bb-tip-icon" aria-hidden="true">
            💡
          </div>
          <div>
            <div className="bb-tip-kicker">{pack.home.tipHeading}</div>
            <div className="bb-tip-text">{tipTitle}</div>
            <small className="bb-tip-meta">
              Estimated potential saving: ~{todayTip.unitsSavedEstimate} units/month
            </small>
          </div>
        </section>
      )}
    </div>
  );
}
