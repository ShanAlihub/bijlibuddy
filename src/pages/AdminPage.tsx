import { useMemo, useState, type FormEvent } from 'react';
import {
  hashPassword,
  loadStore,
  saveStore,
  updateTariffInStore,
  type AnnouncementItem,
  type BillRecord,
  type TipItem,
} from '../lib/store';
import { calculateBill, type ConsumerCategory } from '../lib/tariff';
import { DEFAULT_TARIFF_TABLE, type TariffTable } from '../lib/tariffTable';

type AdminTab =
  | 'tariff'
  | 'samples'
  | 'tips'
  | 'announcements'
  | 'analytics'
  | 'feedback'
  | 'security';

const LOCKOUT_MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

export default function AdminPage() {
  const [store, setStore] = useState(() => loadStore());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('tariff');

  // Setup & Login form state
  const [emailInput, setEmailInput] = useState<string>(
    store.admin.email || 'gshan0909ali@gmail.com'
  );
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');
  const [authSuccess, setAuthSuccess] = useState<string>('');

  // Change password state
  const [oldPw, setOldPw] = useState<string>('');
  const [newPw, setNewPw] = useState<string>('');
  const [newPwConfirm, setNewPwConfirm] = useState<string>('');

  // Tariff editor draft
  const [tariffDraft, setTariffDraft] = useState<TariffTable>(() =>
    structuredClone(store.tariff)
  );
  const [tariffSavedMsg, setTariffSavedMsg] = useState<string>('');

  // Sample bill creation draft
  const [newSampleLabel, setNewSampleLabel] = useState<string>('');
  const [newSampleUnits, setNewSampleUnits] = useState<string>('250');
  const [newSampleCat, setNewSampleCat] = useState<ConsumerCategory>('unprotected');
  const [newSampleLoad, setNewSampleLoad] = useState<string>('2');
  const [newSampleEst, setNewSampleEst] = useState<boolean>(false);

  // Tip creation draft
  const [tipEn, setTipEn] = useState<string>('');
  const [tipUr, setTipUr] = useState<string>('');
  const [tipRo, setTipRo] = useState<string>('');
  const [tipUnits, setTipUnits] = useState<string>('25');

  // Announcement creation draft
  const [annTitle, setAnnTitle] = useState<string>('');
  const [annBody, setAnnBody] = useState<string>('');

  const hasAccount = store.admin.passwordHash !== null;
  const now = Date.now();
  const isLockedOut = Boolean(store.admin.lockedUntil && store.admin.lockedUntil > now);

  const previewBefore = useMemo(
    () =>
      calculateBill(
        { units: 300, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
        store.tariff
      ),
    [store.tariff]
  );

  const previewAfter = useMemo(
    () =>
      calculateBill(
        { units: 300, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
        tariffDraft
      ),
    [tariffDraft]
  );

  const handleFirstRunSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!emailInput.includes('@')) {
      setAuthError('Enter a valid admin email.');
      return;
    }
    if (passwordInput.length < 12) {
      setAuthError('Password must be at least 12 characters.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }

    const digest = await hashPassword(passwordInput);
    const current = loadStore();
    const updated = {
      ...current,
      admin: {
        ...current.admin,
        email: emailInput.trim(),
        passwordHash: digest,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    };
    saveStore(updated);
    setStore(updated);
    setPasswordInput('');
    setConfirmPasswordInput('');
    setIsAuthenticated(true);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const current = loadStore();

    if (current.admin.lockedUntil && current.admin.lockedUntil > Date.now()) {
      const minsLeft = Math.ceil((current.admin.lockedUntil - Date.now()) / 60000);
      setAuthError(`Too many failed attempts. Locked for ~${minsLeft} minute(s).`);
      return;
    }

    const digest = await hashPassword(passwordInput);
    const emailMatches =
      emailInput.trim().toLowerCase() === current.admin.email.trim().toLowerCase();
    const hashMatches = digest === current.admin.passwordHash;

    if (!emailMatches || !hashMatches) {
      const nextAttempts = (current.admin.failedLoginAttempts ?? 0) + 1;
      const lockedUntil =
        nextAttempts >= LOCKOUT_MAX_ATTEMPTS ? Date.now() + LOCKOUT_WINDOW_MS : null;
      const updated = {
        ...current,
        admin: {
          ...current.admin,
          failedLoginAttempts: lockedUntil ? 0 : nextAttempts,
          lockedUntil,
        },
      };
      saveStore(updated);
      setStore(updated);
      setAuthError(
        lockedUntil
          ? 'Too many failed attempts. Account locked for 15 minutes.'
          : 'Invalid credentials.'
      );
      return;
    }

    const updated = {
      ...current,
      admin: { ...current.admin, failedLoginAttempts: 0, lockedUntil: null },
    };
    saveStore(updated);
    setStore(updated);
    setPasswordInput('');
    setIsAuthenticated(true);
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    const oldDigest = await hashPassword(oldPw);
    if (oldDigest !== store.admin.passwordHash) {
      setAuthError('Current password is incorrect.');
      return;
    }
    if (newPw.length < 12) {
      setAuthError('New password must be at least 12 characters.');
      return;
    }
    if (newPw !== newPwConfirm) {
      setAuthError('New passwords do not match.');
      return;
    }
    const newDigest = await hashPassword(newPw);
    const current = loadStore();
    const updated = {
      ...current,
      admin: { ...current.admin, passwordHash: newDigest },
    };
    saveStore(updated);
    setStore(updated);
    setOldPw('');
    setNewPw('');
    setNewPwConfirm('');
    setAuthSuccess('Admin password updated (SHA-256 hash stored locally).');
  };

  if (!isAuthenticated) {
    return (
      <div className="bb-page bb-fade-in">
        <div className="bb-page-header">
          <h1>⚙️ Local settings (admin)</h1>
          <p>
            {hasAccount
              ? 'Login to your local browser tariff & sample-bill settings.'
              : 'First-run setup: create your local settings account. No password is shipped in code.'}
          </p>
        </div>

        <div className="bb-alert bb-alert-teal">
          ℹ️ Stored only in this browser (localStorage) — this is device settings, not a security boundary.
        </div>

        <form
          onSubmit={hasAccount ? (e) => void handleLogin(e) : (e) => void handleFirstRunSetup(e)}
          className="bb-card bb-form-stack"
          style={{ maxWidth: '520px' }}
        >
          <h2>{hasAccount ? 'Admin Login' : 'Create Admin Account'}</h2>

          {authError && <div className="bb-alert bb-alert-danger">{authError}</div>}
          {isLockedOut && !authError && (
            <div className="bb-alert bb-alert-danger">
              Login temporarily locked due to failed attempts. Please wait 15 minutes.
            </div>
          )}

          <label className="bb-field">
            <span>Admin Email</span>
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="bb-input"
            />
          </label>

          <label className="bb-field">
            <span>{hasAccount ? 'Password' : 'Password (min 12 characters)'}</span>
            <input
              type="password"
              required
              minLength={hasAccount ? 1 : 12}
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="bb-input"
            />
          </label>

          {!hasAccount && (
            <label className="bb-field">
              <span>Confirm Password</span>
              <input
                type="password"
                required
                minLength={12}
                value={confirmPasswordInput}
                onChange={(e) => setConfirmPasswordInput(e.target.value)}
                className="bb-input"
              />
            </label>
          )}

          <button type="submit" className="bb-btn bb-btn-primary">
            {hasAccount ? '🔓 Login to Admin' : '🛡️ Create Admin Account'}
          </button>
        </form>
      </div>
    );
  }

  const handleSaveTariff = () => {
    const next = updateTariffInStore(loadStore(), tariffDraft);
    setStore(next);
    setTariffSavedMsg('Tariff table saved! All calculators and sample bills updated immediately.');
    setTimeout(() => setTariffSavedMsg(''), 3500);
  };

  const handleResetTariff = () => {
    const defaults = structuredClone(DEFAULT_TARIFF_TABLE);
    setTariffDraft(defaults);
    const next = updateTariffInStore(loadStore(), defaults);
    setStore(next);
    setTariffSavedMsg('Reset to NEPRA S.R.O. 279(I)/2026 + Nov 2026 defaults.');
  };

  const handleAddSample = (e: FormEvent) => {
    e.preventDefault();
    const u = Math.max(0, Math.round(Number(newSampleUnits) || 200));
    const loadKw = Math.max(0.5, Number(newSampleLoad) || 1);
    const charges = calculateBill(
      { units: u, category: newSampleCat, sanctionedLoadKw: loadKw, isFiler: true, phase: 'single' },
      store.tariff
    );
    const item: BillRecord = {
      id: `sample-${Date.now()}`,
      label: newSampleLabel.trim() || `Sample — ${u} units (${newSampleCat})`,
      month: '2026-11',
      disco: 'LESCO',
      units: u,
      prevReading: 10000,
      presentReading: 10000 + u,
      category: newSampleCat,
      sanctionedLoadKw: loadKw,
      isFiler: true,
      phase: 'single',
      isEstimatedReading: newSampleEst,
      readingDays: newSampleEst ? 35 : 30,
      charges,
      total: charges.total,
      dueDate: '2026-12-18',
      source: 'sample',
      ocrConfirmed: true,
      createdAt: new Date().toISOString(),
    };
    const current = loadStore();
    const next = {
      ...current,
      bills: [item, ...current.bills],
      admin: {
        ...current.admin,
        sampleBills: [...current.admin.sampleBills, item],
      },
    };
    saveStore(next);
    setStore(next);
    setNewSampleLabel('');
  };

  const handleDeleteSample = (id: string) => {
    const current = loadStore();
    const next = {
      ...current,
      bills: current.bills.filter((b) => b.id !== id),
      admin: {
        ...current.admin,
        sampleBills: current.admin.sampleBills.filter((b) => b.id !== id),
      },
    };
    saveStore(next);
    setStore(next);
  };

  const handleAddTip = (e: FormEvent) => {
    e.preventDefault();
    if (!tipEn.trim()) return;
    const tip: TipItem = {
      id: `tip-${Date.now()}`,
      titleEn: tipEn.trim(),
      titleUr: tipUr.trim() || tipEn.trim(),
      titleRo: tipRo.trim() || tipEn.trim(),
      unitsSavedEstimate: Math.max(1, Number(tipUnits) || 20),
      category: 'appliances',
    };
    const current = loadStore();
    const next = {
      ...current,
      admin: { ...current.admin, tips: [tip, ...current.admin.tips] },
    };
    saveStore(next);
    setStore(next);
    setTipEn('');
    setTipUr('');
    setTipRo('');
  };

  const handleDeleteTip = (id: string) => {
    const current = loadStore();
    const next = {
      ...current,
      admin: { ...current.admin, tips: current.admin.tips.filter((t) => t.id !== id) },
    };
    saveStore(next);
    setStore(next);
  };

  const handleAddAnnouncement = (e: FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim()) return;
    const ann: AnnouncementItem = {
      id: `ann-${Date.now()}`,
      title: annTitle.trim(),
      body: annBody.trim(),
      date: new Date().toISOString().slice(0, 10),
      active: true,
    };
    const current = loadStore();
    const next = {
      ...current,
      admin: { ...current.admin, announcements: [ann, ...current.admin.announcements] },
    };
    saveStore(next);
    setStore(next);
    setAnnTitle('');
    setAnnBody('');
  };

  const toggleAnnouncement = (id: string) => {
    const current = loadStore();
    const next = {
      ...current,
      admin: {
        ...current.admin,
        announcements: current.admin.announcements.map((a) =>
          a.id === id ? { ...a, active: !a.active } : a
        ),
      },
    };
    saveStore(next);
    setStore(next);
  };

  const deleteAnnouncement = (id: string) => {
    const current = loadStore();
    const next = {
      ...current,
      admin: {
        ...current.admin,
        announcements: current.admin.announcements.filter((a) => a.id !== id),
      },
    };
    saveStore(next);
    setStore(next);
  };

  const markFeedbackFixed = (id: string) => {
    const current = loadStore();
    const next = {
      ...current,
      admin: {
        ...current.admin,
        feedback: current.admin.feedback.map((f) => (f.id === id ? { ...f, fixed: true } : f)),
      },
    };
    saveStore(next);
    setStore(next);
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-drawer-header">
        <div>
          <h1>⚙️ Local settings (admin)</h1>
          <small>Logged in as {store.admin.email} · Stored locally in browser · Changes apply immediately</small>
        </div>
        <button
          type="button"
          className="bb-btn bb-btn-outline"
          onClick={() => setIsAuthenticated(false)}
        >
          🚪 Logout
        </button>
      </div>

      <div className="bb-tabs" role="tablist">
        {(
          [
            ['tariff', '🧮 Tariff Editor'],
            ['samples', '⚡ Sample Bills'],
            ['tips', '💡 Tips'],
            ['announcements', '📢 Announcements'],
            ['analytics', '📊 Analytics'],
            ['feedback', `🚩 Feedback (${store.admin.feedback.filter((f) => !f.fixed).length})`],
            ['security', '🔐 Security'],
          ] as [AdminTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`bb-tab-btn ${activeTab === key ? 'is-active' : ''}`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'tariff' && (
        <section className="bb-card bb-form-stack">
          <div className="bb-drawer-header">
            <h2>Tariff Table Editor</h2>
            <div className="bb-action-bar">
              <button type="button" className="bb-btn bb-btn-primary" onClick={handleSaveTariff}>
                💾 Save Live Tariff
              </button>
              <button type="button" className="bb-btn bb-btn-outline" onClick={handleResetTariff}>
                ↺ Reset to NEPRA Defaults
              </button>
            </div>
          </div>

          {tariffSavedMsg && <div className="bb-alert bb-alert-green">✅ {tariffSavedMsg}</div>}

          <div className="bb-alert bb-alert-teal">
            <strong>Live 300-Unit Unprotected Preview (1 kW):</strong> Stored:{' '}
            <strong>Rs {previewBefore.total.toLocaleString('en-PK')}</strong> → Draft:{' '}
            <strong>Rs {previewAfter.total.toLocaleString('en-PK')}</strong>
          </div>

          <div className="bb-form-grid">
            <label className="bb-field">
              <span>Source Label</span>
              <input
                type="text"
                value={tariffDraft.sourceLabel}
                onChange={(e) => setTariffDraft({ ...tariffDraft, sourceLabel: e.target.value })}
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Updated Date</span>
              <input
                type="text"
                value={tariffDraft.updatedAt}
                onChange={(e) => setTariffDraft({ ...tariffDraft, updatedAt: e.target.value })}
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>FCA Rate (Rs/unit)</span>
              <input
                type="number"
                step="0.0001"
                value={tariffDraft.fca.ratePerUnit}
                onChange={(e) =>
                  setTariffDraft({
                    ...tariffDraft,
                    fca: { ...tariffDraft.fca, ratePerUnit: Number(e.target.value) || 0 },
                  })
                }
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>FCA S.R.O. / Date Label</span>
              <input
                type="text"
                value={tariffDraft.fca.sroRef}
                onChange={(e) =>
                  setTariffDraft({
                    ...tariffDraft,
                    fca: { ...tariffDraft.fca, sroRef: e.target.value },
                  })
                }
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>QTA Rate (Rs/unit)</span>
              <input
                type="number"
                step="0.0001"
                value={tariffDraft.qta.ratePerUnit}
                onChange={(e) =>
                  setTariffDraft({
                    ...tariffDraft,
                    qta: { ...tariffDraft.qta, ratePerUnit: Number(e.target.value) || 0 },
                  })
                }
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>GST Rate (e.g. 0.18 = 18%)</span>
              <input
                type="number"
                step="0.01"
                value={tariffDraft.gstRate}
                onChange={(e) =>
                  setTariffDraft({ ...tariffDraft, gstRate: Number(e.target.value) || 0 })
                }
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Electricity Duty Rate (0 for Punjab domestic)</span>
              <input
                type="number"
                step="0.001"
                value={tariffDraft.electricityDutyRate}
                onChange={(e) =>
                  setTariffDraft({
                    ...tariffDraft,
                    electricityDutyRate: Number(e.target.value) || 0,
                  })
                }
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Debt Surcharge (Unprotected Rs/unit)</span>
              <input
                type="number"
                step="0.01"
                value={tariffDraft.debtSurcharge.unprotected}
                onChange={(e) =>
                  setTariffDraft({
                    ...tariffDraft,
                    debtSurcharge: {
                      ...tariffDraft.debtSurcharge,
                      unprotected: Number(e.target.value) || 0,
                    },
                  })
                }
                className="bb-input"
              />
            </label>
          </div>

          <h3>Unprotected Slabs (Rate Rs/unit &amp; Fixed Charge Rs/kW)</h3>
          <div className="bb-form-grid">
            {tariffDraft.unprotectedSlabs.map((slab, idx) => (
              <div key={slab.id} className="bb-qa-border">
                <strong>{slab.label}</strong>
                <div className="bb-form-grid" style={{ marginTop: '0.4rem' }}>
                  <label className="bb-field">
                    <span>Rate/unit</span>
                    <input
                      type="number"
                      step="0.01"
                      value={slab.ratePerUnit}
                      onChange={(e) => {
                        const nextSlabs = [...tariffDraft.unprotectedSlabs];
                        nextSlabs[idx] = { ...slab, ratePerUnit: Number(e.target.value) || 0 };
                        setTariffDraft({ ...tariffDraft, unprotectedSlabs: nextSlabs });
                      }}
                      className="bb-input"
                    />
                  </label>
                  <label className="bb-field">
                    <span>Fixed/kW</span>
                    <input
                      type="number"
                      step="1"
                      value={slab.fixedChargePerKw}
                      onChange={(e) => {
                        const nextSlabs = [...tariffDraft.unprotectedSlabs];
                        nextSlabs[idx] = {
                          ...slab,
                          fixedChargePerKw: Number(e.target.value) || 0,
                        };
                        setTariffDraft({ ...tariffDraft, unprotectedSlabs: nextSlabs });
                      }}
                      className="bb-input"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'samples' && (
        <section className="bb-card bb-form-stack">
          <h2>Sample Bills Manager ({store.admin.sampleBills.length})</h2>
          <form onSubmit={handleAddSample} className="bb-form-grid bb-qa-border">
            <label className="bb-field">
              <span>Label</span>
              <input
                type="text"
                value={newSampleLabel}
                onChange={(e) => setNewSampleLabel(e.target.value)}
                placeholder="e.g. Sample D — 250 units"
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Units</span>
              <input
                type="number"
                value={newSampleUnits}
                onChange={(e) => setNewSampleUnits(e.target.value)}
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Category</span>
              <select
                value={newSampleCat}
                onChange={(e) => setNewSampleCat(e.target.value as ConsumerCategory)}
                className="bb-input"
              >
                <option value="protected">Protected</option>
                <option value="unprotected">Unprotected</option>
                <option value="lifeline">Lifeline</option>
              </select>
            </label>
            <label className="bb-field">
              <span>Load (kW)</span>
              <input
                type="number"
                step="0.5"
                value={newSampleLoad}
                onChange={(e) => setNewSampleLoad(e.target.value)}
                className="bb-input"
              />
            </label>
            <label className="bb-checkbox-row">
              <input
                type="checkbox"
                checked={newSampleEst}
                onChange={(e) => setNewSampleEst(e.target.checked)}
              />
              <span>Estimated Reading ("E")</span>
            </label>
            <button type="submit" className="bb-btn bb-btn-primary">
              + Add Sample Bill
            </button>
          </form>

          <div className="bb-qa-grid">
            {store.admin.sampleBills.map((sb) => (
              <div key={sb.id} className="bb-qa-border">
                <strong>{sb.label}</strong>
                <p>
                  {sb.units} units · {sb.category} · {sb.sanctionedLoadKw} kW ·{' '}
                  <strong>Rs {sb.total.toLocaleString('en-PK')}</strong>
                </p>
                <button
                  type="button"
                  className="bb-btn bb-btn-outline"
                  onClick={() => handleDeleteSample(sb.id)}
                >
                  🗑️ Delete
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'tips' && (
        <section className="bb-card bb-form-stack">
          <h2>Savings Tips Library</h2>
          <form onSubmit={handleAddTip} className="bb-form-grid bb-qa-border">
            <label className="bb-field">
              <span>Tip (English)</span>
              <input
                type="text"
                required
                value={tipEn}
                onChange={(e) => setTipEn(e.target.value)}
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Tip (Roman Urdu)</span>
              <input
                type="text"
                value={tipRo}
                onChange={(e) => setTipRo(e.target.value)}
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Tip (Urdu)</span>
              <input
                type="text"
                value={tipUr}
                onChange={(e) => setTipUr(e.target.value)}
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Est. Units Saved/Mo</span>
              <input
                type="number"
                value={tipUnits}
                onChange={(e) => setTipUnits(e.target.value)}
                className="bb-input"
              />
            </label>
            <button type="submit" className="bb-btn bb-btn-primary">
              + Add Tip
            </button>
          </form>

          <div className="bb-qa-grid">
            {store.admin.tips.map((t) => (
              <div key={t.id} className="bb-qa-border">
                <strong>{t.titleEn}</strong>
                <p>{t.titleRo}</p>
                <button
                  type="button"
                  className="bb-btn bb-btn-outline"
                  onClick={() => handleDeleteTip(t.id)}
                >
                  🗑️ Delete
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'announcements' && (
        <section className="bb-card bb-form-stack">
          <h2>Home Announcements Strip</h2>
          <form onSubmit={handleAddAnnouncement} className="bb-form-grid bb-qa-border">
            <label className="bb-field">
              <span>Title</span>
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Body</span>
              <input
                type="text"
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                className="bb-input"
              />
            </label>
            <button type="submit" className="bb-btn bb-btn-primary">
              + Publish Announcement
            </button>
          </form>

          <div className="bb-qa-grid">
            {store.admin.announcements.map((a) => (
              <div key={a.id} className="bb-qa-border">
                <strong>{a.title}</strong> ({a.active ? 'Active' : 'Paused'})
                <p>{a.body}</p>
                <div className="bb-action-bar">
                  <button
                    type="button"
                    className="bb-btn bb-btn-outline"
                    onClick={() => toggleAnnouncement(a.id)}
                  >
                    {a.active ? '⏸ Pause' : '▶ Activate'}
                  </button>
                  <button
                    type="button"
                    className="bb-btn bb-btn-outline"
                    onClick={() => deleteAnnouncement(a.id)}
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'analytics' && (
        <section className="bb-card bb-form-stack">
          <h2>Live Analytics (Real Store Counters)</h2>
          <div className="bb-kpi-grid-3">
            <div className="bb-qa-border">
              <span>Bills Checked</span>
              <div>
                <strong>{store.admin.analytics.billsChecked}</strong>
              </div>
            </div>
            <div className="bb-qa-border">
              <span>Plans Made</span>
              <div>
                <strong>{store.admin.analytics.plansMade}</strong>
              </div>
            </div>
            <div className="bb-qa-border">
              <span>Complaint Letters Generated</span>
              <div>
                <strong>{store.admin.analytics.lettersGenerated}</strong>
              </div>
            </div>
            <div className="bb-qa-border">
              <span>Solar Quotes Saved</span>
              <div>
                <strong>{store.admin.analytics.solarQuotes}</strong>
              </div>
            </div>
            <div className="bb-qa-border">
              <span>Users</span>
              <div>
                <strong>{store.admin.analytics.users}</strong>
              </div>
            </div>
            <div className="bb-qa-border">
              <span>Monthly Usage</span>
              <div>
                {Object.entries(store.admin.analytics.monthlyUsage).map(([month, count]) => (
                  <div key={month}>
                    <strong>{month}:</strong> {count} bill(s)
                  </div>
                ))}
              </div>
            </div>
          </div>

          <h3>Top Crew Questions Asked</h3>
          {store.admin.analytics.topQuestions.length === 0 ? (
            <p>No questions asked yet on /ask.</p>
          ) : (
            <ul>
              {store.admin.analytics.topQuestions.map((tq) => (
                <li key={tq.question}>
                  {tq.question} — <strong>{tq.count}x</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {activeTab === 'feedback' && (
        <section className="bb-card bb-form-stack">
          <h2>OCR Correction &amp; Feedback Inbox</h2>
          {store.admin.feedback.length === 0 ? (
            <p>No OCR misread reports logged yet.</p>
          ) : (
            <div className="bb-qa-grid">
              {store.admin.feedback.map((fb) => (
                <div key={fb.id} className="bb-qa-border">
                  <span className="bb-source-badge">{fb.fixed ? 'Fixed' : 'Open'}</span>
                  <p>
                    <strong>{fb.field}</strong>: OCR={fb.ocrValue} → User={fb.correctedValue}
                  </p>
                  <small>{fb.note}</small>
                  {!fb.fixed && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <button
                        type="button"
                        className="bb-btn bb-btn-primary"
                        onClick={() => markFeedbackFixed(fb.id)}
                      >
                        ✅ Mark Fixed
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'security' && (
        <form onSubmit={(e) => void handleChangePassword(e)} className="bb-card bb-form-stack">
          <h2>Change Admin Password</h2>
          {authError && <div className="bb-alert bb-alert-danger">{authError}</div>}
          {authSuccess && <div className="bb-alert bb-alert-green">{authSuccess}</div>}

          <label className="bb-field">
            <span>Current Password</span>
            <input
              type="password"
              required
              value={oldPw}
              onChange={(e) => setOldPw(e.target.value)}
              className="bb-input"
            />
          </label>
          <label className="bb-field">
            <span>New Password (min 12 characters)</span>
            <input
              type="password"
              required
              minLength={12}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="bb-input"
            />
          </label>
          <label className="bb-field">
            <span>Confirm New Password</span>
            <input
              type="password"
              required
              minLength={12}
              value={newPwConfirm}
              onChange={(e) => setNewPwConfirm(e.target.value)}
              className="bb-input"
            />
          </label>
          <button type="submit" className="bb-btn bb-btn-primary">
            🔐 Update Password
          </button>
        </form>
      )}
    </div>
  );
}
