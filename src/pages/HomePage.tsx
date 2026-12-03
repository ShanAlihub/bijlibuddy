import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdSlot from '../components/AdSlot';
import {
  IconArrowRight,
  IconBolt,
  IconBook,
  IconMessage,
  IconShield,
  IconSun,
} from '../components/Icons';
import { useLanguage } from '../lib/LanguageContext';
import { loadStore } from '../lib/store';
import { calculateBill } from '../lib/tariff';
import { getInstalls, recordInstall, recordVisitOnce } from '../lib/visits';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function HomePage() {
  const { lang, pack } = useLanguage();
  const store = loadStore();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pwaNotice, setPwaNotice] = useState<string>('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [visits, setVisits] = useState(0);
  const [installs, setInstalls] = useState(0);

  useEffect(() => {
    setVisits(recordVisitOnce());
    setInstalls(getInstalls());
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
      if (choice.outcome === 'accepted') {
        setInstalls(recordInstall());
      }
      setPwaNotice(
        choice.outcome === 'accepted'
          ? 'BijliBuddy installed as an app with offline tariff cache.'
          : 'Install dismissed — all features remain available in your browser.'
      );
      setDeferredPrompt(null);
      return;
    }
    setPwaNotice(
      'To install: open your browser menu and select "Add to Home Screen" or "Install App".'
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
  const cliff300 = calculateBill(
    { units: 300, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true },
    store.tariff
  ).total;
  const cliff301 = calculateBill(
    { units: 301, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true },
    store.tariff
  ).total;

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
      {/* Clean Hero: 1 short line, 2 CTAs, 3 step chips, 1 real photo */}
      <section className="bb-hero-clean">
        <div>
          <h1 className="bb-hero-title">
            {pack.home.title} — <span className="bb-tagline-accent">{pack.home.tagline}</span>
          </h1>
          <p className="bb-hero-sub">{pack.home.subtitle}</p>

          <div className="bb-hero-actions">
            <Link to="/upload" className="bb-btn bb-btn-primary">
              <IconBolt size={18} />
              <span>{pack.home.ctaPrimary}</span>
            </Link>
            <Link to="/upload?tab=sample" className="bb-btn bb-btn-amber">
              <span>{pack.home.ctaSample}</span>
            </Link>
          </div>

          <div className="bb-step-chips" aria-label={pack.home.howTitle}>
            <span className="bb-step-chip">
              <span className="bb-step-chip-num">1</span>
              <span>Scan or enter units</span>
            </span>
            <span className="bb-step-chip">
              <span className="bb-step-chip-num">2</span>
              <span>Exact NEPRA hisab</span>
            </span>
            <span className="bb-step-chip">
              <span className="bb-step-chip-num">3</span>
              <span>6-agent savings plan</span>
            </span>
          </div>
        </div>

        <div className="bb-hero-photo-card">
          {heroImgFailed ? (
            <div className="bb-hero-fallback" role="img" aria-label="Rooftop solar installation">
              <IconSun size={44} />
              <strong>Rooftop solar · Save with daytime self-use</strong>
              <span>Export Rs 8.13/unit · Grid import Rs 37–55/unit</span>
            </div>
          ) : (
            <img
              src="./images/solar-home.jpg"
              alt="Residential rooftop solar installation in sunlight"
              className="bb-hero-img"
              loading="eager"
              onError={() => setHeroImgFailed(true)}
            />
          )}
          <div className="bb-hero-cliff-bar">
            <div>
              <span className="bb-stat-chip">200-Unit Cliff</span>
              <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: '0.2rem' }}>
                1 extra unit breaks protected rate for 6 months
              </div>
            </div>
            <strong className="bb-money" style={{ color: 'var(--green-dark)', fontSize: '1.05rem' }}>
              Rs {cliff200.toLocaleString('en-PK')} → Rs {cliff201.toLocaleString('en-PK')}
            </strong>
          </div>
        </div>
      </section>

      {/* Live stats — real counts only, no invented numbers */}
      <section className="bb-stats-strip" aria-label="Live site stats">
        <div className="bb-stat">
          <strong>{visits.toLocaleString('en-PK')}</strong>
          <span>Visits (this browser) since launch</span>
        </div>
        <div className="bb-stat">
          <strong>{store.admin.analytics.billsChecked.toLocaleString('en-PK')}</strong>
          <span>Bills checked</span>
        </div>
        <div className="bb-stat">
          <strong>{installs.toLocaleString('en-PK')}</strong>
          <span>App installs (this browser)</span>
        </div>
        <div className="bb-stat">
          <strong>Dec 2026</strong>
          <span>Tariff valid · {store.tariff.sourceLabel}</span>
        </div>
      </section>

      <AdSlot placement="home-top" label="Sponsored" />

      {/* Single Tip Strip */}
      {todayTip && (
        <section className="bb-tip-strip" aria-label={pack.home.tipHeading}>
          <div className="bb-tip-strip-left">
            <span className="bb-tip-label">{pack.home.tipHeading}</span>
            <span className="bb-tip-strip-text">{tipTitle}</span>
          </div>
          <Link to="/plan" className="bb-btn bb-btn-outline bb-btn-sm">
            <span>Save ~{todayTip.unitsSavedEstimate} u/mo</span>
            <IconArrowRight size={15} />
          </Link>
        </section>
      )}

      {/* Concise 4-Tool Strip */}
      <nav className="bb-home-links-row" aria-label="Quick tools">
        <Link to="/guardian" className="bb-mini-nav-card">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconShield size={18} />
            <span>{pack.nav.guardian}</span>
          </span>
          <IconArrowRight size={16} />
        </Link>
        <Link to="/solar" className="bb-mini-nav-card">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconSun size={18} />
            <span>{pack.nav.solar}</span>
          </span>
          <IconArrowRight size={16} />
        </Link>
        <Link to="/ask" className="bb-mini-nav-card">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconMessage size={18} />
            <span>{pack.nav.askCrew}</span>
          </span>
          <IconArrowRight size={16} />
        </Link>
        <Link to="/blog" className="bb-mini-nav-card">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconBook size={18} />
            <span>Tariff Blog</span>
          </span>
          <IconArrowRight size={16} />
        </Link>
      </nav>

      {/* Slab cliffs — the two numbers every household must know */}
      <section className="bb-section" aria-label="Slab cliffs">
        <h2 className="bb-section-title">Do numbers jo bill badal dete hain</h2>
        <div className="bb-qa-grid">
          <article className="bb-card bb-form-stack">
            <span className="bb-stat-chip">200-Unit Cliff</span>
            <p style={{ margin: 0 }}>
              Protected <strong>200 units: Rs {cliff200.toLocaleString('en-PK')}</strong> → 201
              units unprotected: <strong className="bb-money">Rs {cliff201.toLocaleString('en-PK')}</strong>.
              1 unit ka farq: <strong>Rs {(cliff201 - cliff200).toLocaleString('en-PK')}</strong>.
            </p>
            <Link to="/guardian" className="bb-btn bb-btn-outline bb-btn-sm">
              Guardian se check karein →
            </Link>
          </article>
          <article className="bb-card bb-form-stack">
            <span className="bb-stat-chip">300 vs 301 Slab Jump</span>
            <p style={{ margin: 0 }}>
              <strong>300 units: Rs {cliff300.toLocaleString('en-PK')}</strong> → 301 units:{' '}
              <strong className="bb-money">Rs {cliff301.toLocaleString('en-PK')}</strong>. 1 unit
              ka farq: <strong>Rs {(cliff301 - cliff300).toLocaleString('en-PK')}</strong> — slab
              rate poori units par lagta hai.
            </p>
            <Link to="/calculators" className="bb-btn bb-btn-outline bb-btn-sm">
              Calculators kholein →
            </Link>
          </article>
        </div>
      </section>

      {/* More tools */}
      <section className="bb-section" aria-label="More tools">
        <h2 className="bb-section-title">Aur tools — bill se mutaliq sab kuch</h2>
        <nav className="bb-home-links-row">
          <Link to="/calculators" className="bb-mini-nav-card">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <IconBolt size={18} />
              <span>Bill Calculators</span>
            </span>
            <IconArrowRight size={16} />
          </Link>
          <Link to="/agent" className="bb-mini-nav-card">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <IconMessage size={18} />
              <span>Agent se poochhein</span>
            </span>
            <IconArrowRight size={16} />
          </Link>
          <Link to="/faq" className="bb-mini-nav-card">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <IconBook size={18} />
              <span>FAQs</span>
            </span>
            <IconArrowRight size={16} />
          </Link>
          <Link to="/how-to-use" className="bb-mini-nav-card">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <IconShield size={18} />
              <span>Kaise use karein?</span>
            </span>
            <IconArrowRight size={16} />
          </Link>
        </nav>
      </section>

      {/* App download — honest PWA install; APK wrapper comes after the buildathon */}
      <section className="bb-card bb-app-download" aria-label="Download the app">
        <div>
          <h2 style={{ margin: 0 }}>📱 BijliBuddy App Download</h2>
          <p style={{ margin: '0.35rem 0 0' }}>
            BijliBuddy ko apne phone par app ki tarah install karein — offline tariff ke saath,
            bina Play Store ke. APK file wala version buildathon ke baad aaye ga.
          </p>
          {pwaNotice && <div className="bb-alert bb-alert-teal">{pwaNotice}</div>}
        </div>
        <div className="bb-action-bar">
          <button type="button" className="bb-btn bb-btn-primary" onClick={() => void handleInstallPwa()}>
            ⬇ Install App
          </button>
          <Link to="/how-to-use" className="bb-btn bb-btn-outline">
            Install guide →
          </Link>
        </div>
      </section>

      <AdSlot placement="home-bottom" label="Sponsored" />

      {/* Explanations & Tariff Notices cleanly tucked inside <details> */}
      <details className="bb-details-card">
        <summary className="bb-details-summary">
          <span>
            Active Tariff ({store.tariff.updatedAt} · {store.tariff.sourceLabel}) &amp; How It Works
          </span>
          <span className="bb-source-badge">{activeAnnouncements.length} notice(s)</span>
        </summary>
        <div className="bb-details-body">
          <p style={{ margin: 0 }}>
            <strong>Tariff Rates:</strong> FCA Rs {store.tariff.fca.ratePerUnit.toFixed(4)}/u (
            {store.tariff.fca.sroRef}), QTA Rs {store.tariff.qta.ratePerUnit.toFixed(4)}/u (
            {store.tariff.qta.label}). Deterministic NEPRA code — zero LLM rupee math, and bill
            photos stay in your browser.
          </p>

          {activeAnnouncements.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {activeAnnouncements.map((ann) => (
                <div key={ann.id} className="bb-alert bb-alert-amber">
                  <strong>{ann.title}:</strong> {ann.body}
                </div>
              ))}
            </div>
          )}

          <div className="bb-action-bar">
            <button
              type="button"
              className="bb-btn bb-btn-outline bb-btn-sm"
              onClick={() => void handleInstallPwa()}
            >
              {pack.home.ctaInstallPwa}
            </button>
            <Link to="/sources" className="bb-btn bb-btn-outline bb-btn-sm">
              Verify Legal Sources
            </Link>
          </div>

          {pwaNotice && <div className="bb-alert bb-alert-teal">{pwaNotice}</div>}
        </div>
      </details>
    </div>
  );
}
