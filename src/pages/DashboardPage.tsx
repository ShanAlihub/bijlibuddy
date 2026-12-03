import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import DashboardShell, { type DashboardNavItem } from '../components/DashboardShell';
import {
  IconBarChart,
  IconSettings,
  IconShield,
  IconSun,
  IconTrendingDown,
  IconUser,
} from '../components/Icons';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import type { LaunchLanguage } from '../lib/i18n';
import { downloadReminderIcs } from '../lib/ics';
import { computeSolarAnalysis } from '../lib/solar';
import {
  changeAccountEmail,
  changeAccountPassword,
  exportBillsJson,
  importBillsJson,
  loadStore,
  resetStore,
  saveStore,
  updateUserDisplayName,
  type ReminderItem,
} from '../lib/store';
import { calculateBill, cliffWarning, unitsLeftToSlab } from '../lib/tariff';

type UserTab = 'bills' | 'history' | 'guardian' | 'plan' | 'solar' | 'settings' | 'profile';

export default function DashboardPage() {
  const { session, setSession, logout } = useAuth();
  const { lang, setLang, bigText, toggleBigText } = useLanguage();
  const navigate = useNavigate();

  const [store, setStore] = useState(() => loadStore());
  const [activeTab, setActiveTab] = useState<UserTab>('bills');
  const [statusMsg, setStatusMsg] = useState('');

  // Inline Guardian quick check
  const latestBill = store.bills[0] ?? store.admin.sampleBills[0];
  const [prevRead, setPrevRead] = useState(String(latestBill?.presentReading ?? 14000));
  const [currRead, setCurrRead] = useState(String((latestBill?.presentReading ?? 14000) + 180));

  // Profile & password
  const [displayName, setDisplayName] = useState(session?.name ?? store.users.name);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showPwMeta, setShowPwMeta] = useState(false);

  // Email change
  const [newEmail, setNewEmail] = useState('');
  const [emailPw, setEmailPw] = useState('');
  const [emailMsg, setEmailMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const billsLive = useMemo(() => {
    return store.bills.map((bill) => {
      const charges = calculateBill(
        {
          units: bill.units,
          category: bill.category,
          sanctionedLoadKw: bill.sanctionedLoadKw,
          isFiler: bill.isFiler,
          phase: bill.phase,
          tou: bill.tou,
        },
        store.tariff
      );
      return { ...bill, charges, total: charges.total };
    });
  }, [store.bills, store.tariff]);

  const guardianUnits = Math.max(0, Math.round((Number(currRead) || 0) - (Number(prevRead) || 0)));

  // Monthly analytics (this month vs last month, from saved bill history)
  const monthlyStats = useMemo(() => {
    const now = new Date();
    const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonth = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}`;
    const sum = (month: string) => {
      const rows = billsLive.filter((b) => b.month === month);
      return {
        count: rows.length,
        units: rows.reduce((a, b) => a + b.units, 0),
        total: rows.reduce((a, b) => a + b.total, 0),
      };
    };
    const cur = sum(thisMonth);
    const prev = sum(lastMonth);
    return {
      thisMonth,
      lastMonth,
      cur,
      prev,
      avgPerUnit: cur.units > 0 ? cur.total / cur.units : 0,
      delta: prev.total > 0 ? cur.total - prev.total : 0,
    };
  }, [billsLive]);
  const guardianLeft = useMemo(
    () => unitsLeftToSlab(guardianUnits, latestBill?.category ?? 'protected', store.tariff),
    [guardianUnits, latestBill?.category, store.tariff]
  );
  const guardianCliff = useMemo(
    () =>
      cliffWarning(
        guardianUnits,
        latestBill?.category ?? 'protected',
        latestBill?.category === 'protected',
        store.tariff,
        latestBill?.sanctionedLoadKw ?? 1
      ),
    [guardianUnits, latestBill, store.tariff]
  );

  const solarSummary = useMemo(
    () => computeSolarAnalysis(latestBill?.units ?? 320, latestBill ?? null, store.tariff),
    [latestBill, store.tariff]
  );

  if (!session) {
    return <Navigate to="/login" replace />;
  }
  if (session.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  const accountRecord = (store.accounts ?? []).find(
    (a) => a.email.toLowerCase() === session.email.toLowerCase()
  );

  const handleAddReminder = () => {
    const current = loadStore();
    const due = latestBill?.dueDate ?? '2026-12-15';
    const item: ReminderItem = {
      id: `rem-${Date.now()}`,
      billId: latestBill?.id ?? 'manual',
      dueDate: due,
      readingDate: '20th of month',
      done: false,
      label: `Monthly bill check (${latestBill?.units ?? 0}u · due ${due})`,
    };
    const next = { ...current, reminders: [item, ...current.reminders] };
    saveStore(next);
    setStore(next);
  };

  const toggleReminder = (id: string) => {
    const current = loadStore();
    const next = {
      ...current,
      reminders: current.reminders.map((r) => (r.id === id ? { ...r, done: !r.done } : r)),
    };
    saveStore(next);
    setStore(next);
  };

  const handleSaveName = (e: FormEvent) => {
    e.preventDefault();
    const updated = updateUserDisplayName(session.email, displayName);
    setStore(updated);
    setSession({ ...session, name: displayName.trim() || session.name });
    setPwMsg({ ok: true, text: 'Profile name updated.' });
  };

  const handleChangePw = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPw !== confirmPw) {
      setPwMsg({ ok: false, text: 'New passwords do not match.' });
      return;
    }
    const res = await changeAccountPassword(session.email, 'user', oldPw, newPw);
    setPwMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setOldPw('');
      setNewPw('');
      setConfirmPw('');
      setStore(loadStore());
    }
  };

  const handleChangeEmail = async (e: FormEvent) => {
    e.preventDefault();
    setEmailMsg(null);
    const res = await changeAccountEmail(session.email, emailPw, newEmail);
    setEmailMsg({ ok: res.ok, text: res.message });
    if (res.ok && res.session) {
      setSession(res.session);
      setNewEmail('');
      setEmailPw('');
      setStore(loadStore());
    }
  };

  const navItems: DashboardNavItem<UserTab>[] = [
    { id: 'bills', label: 'My Bills', icon: <IconBarChart size={17} />, badge: billsLive.length },
    { id: 'history', label: 'History & Analytics', icon: <IconTrendingDown size={17} /> },
    { id: 'guardian', label: 'Guardian', icon: <IconShield size={17} /> },
    { id: 'plan', label: 'Savings Plan', icon: <IconTrendingDown size={17} />, badge: store.plans.length },
    { id: 'solar', label: 'Solar', icon: <IconSun size={17} /> },
    { id: 'settings', label: 'Settings & Reminders', icon: <IconSettings size={17} /> },
    { id: 'profile', label: 'Profile & Password', icon: <IconUser size={17} /> },
  ];

  return (
    <DashboardShell
      title={session.name}
      subtitle={session.email}
      roleBadge="User"
      items={navItems}
      activeId={activeTab}
      onSelect={setActiveTab}
      onLogout={() => {
        logout();
        navigate('/');
      }}
      headerActions={
        <Link to="/upload" className="bb-btn bb-btn-primary bb-btn-sm">
          + Check New Bill
        </Link>
      }
    >
      {activeTab === 'bills' && (
        <>
          <div className="bb-kpi-grid-3">
            <div className="bb-card bb-kpi-box">
              <span>Bills Checked</span>
              <strong>{billsLive.length}</strong>
            </div>
            <div className="bb-card bb-kpi-box">
              <span>Monthly Streak</span>
              <strong>{store.users.streakMonths} month(s)</strong>
            </div>
            <div className="bb-card bb-kpi-box">
              <span>Active Reminders</span>
              <strong>{store.reminders.filter((r) => !r.done).length}</strong>
            </div>
          </div>

          <div className="bb-action-bar">
            <button
              type="button"
              className="bb-btn bb-btn-outline bb-btn-sm"
              onClick={() => {
                const json = exportBillsJson(store);
                const blob = new Blob([json], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `bijlibuddy-bills-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                setStatusMsg('Exported bills backup JSON.');
              }}
            >
              Export Bills JSON
            </button>

            <label className="bb-btn bb-btn-outline bb-btn-sm">
              Import Bills JSON
              <input
                type="file"
                accept="application/json,.json"
                className="bb-sr-input"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    const res = importBillsJson(loadStore(), String(reader.result || ''));
                    setStore(res.store);
                    setStatusMsg(res.message);
                  };
                  reader.readAsText(file);
                }}
              />
            </label>

            <button
              type="button"
              className="bb-btn bb-btn-outline bb-btn-sm"
              onClick={() => {
                const fresh = resetStore();
                setStore(fresh);
                setStatusMsg('Local bill history reset to sample defaults.');
              }}
            >
              Reset Local Bills
            </button>
          </div>

          {statusMsg && <div className="bb-alert bb-alert-green">{statusMsg}</div>}

          <div className="bb-qa-grid">
            {billsLive.map((bill) => (
              <article key={bill.id} className="bb-card bb-sample-card">
                <div className="bb-sample-top">
                  <span className="bb-source-badge">{bill.disco}</span>
                  <span className="bb-source-badge">{bill.charges.effectiveCategory}</span>
                </div>
                <h3 style={{ margin: 0 }}>{bill.label}</h3>
                <div className="bb-sample-stats">
                  <span>{bill.month}</span>
                  <span>{bill.units} units</span>
                  <strong className="bb-money">Rs {bill.total.toLocaleString('en-PK')}</strong>
                </div>
                <div className="bb-action-bar">
                  <Link to={`/result/${bill.id}`} className="bb-btn bb-btn-primary bb-btn-sm">
                    Open Result
                  </Link>
                  <Link to={`/plan/${bill.id}`} className="bb-btn bb-btn-outline bb-btn-sm">
                    Plan
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {activeTab === 'history' && (
        <section className="bb-form-stack">
          <div className="bb-kpi-grid-3">
            <div className="bb-card bb-kpi-box">
              <span>Bills this month ({monthlyStats.thisMonth})</span>
              <strong>{monthlyStats.cur.count}</strong>
            </div>
            <div className="bb-card bb-kpi-box">
              <span>Units this month</span>
              <strong>{monthlyStats.cur.units} u</strong>
            </div>
            <div className="bb-card bb-kpi-box">
              <span>Total this month</span>
              <strong className="bb-money">Rs {monthlyStats.cur.total.toLocaleString('en-PK')}</strong>
            </div>
            <div className="bb-card bb-kpi-box">
              <span>Avg rate / unit</span>
              <strong>Rs {monthlyStats.avgPerUnit.toFixed(2)}</strong>
            </div>
            <div className="bb-card bb-kpi-box">
              <span>Last month ({monthlyStats.lastMonth})</span>
              <strong className="bb-money">Rs {monthlyStats.prev.total.toLocaleString('en-PK')}</strong>
            </div>
            <div className="bb-card bb-kpi-box">
              <span>Change vs last month</span>
              <strong className="bb-money">
                {monthlyStats.prev.total > 0
                  ? `${monthlyStats.delta >= 0 ? '+' : ''}Rs ${monthlyStats.delta.toLocaleString('en-PK')}`
                  : '—'}
              </strong>
            </div>
          </div>

          <div className="bb-card bb-form-stack">
            <h2>Full Bill History ({billsLive.length})</h2>
            <p className="bb-info-note">
              Har checked bill yahin save hota hai — month, units, total aur category ke saath.
            </p>
            <div className="bb-qa-grid">
              {billsLive.map((bill) => (
                <article key={bill.id} className="bb-qa-border bb-form-stack">
                  <div>
                    <strong>{bill.label}</strong>{' '}
                    <span className="bb-source-badge">{bill.month}</span>
                  </div>
                  <p style={{ margin: 0 }}>
                    {bill.units} units · {bill.charges.effectiveCategory} · {bill.disco} ·{' '}
                    <strong className="bb-money">Rs {bill.total.toLocaleString('en-PK')}</strong>
                  </p>
                  <div className="bb-action-bar">
                    <Link to={`/result/${bill.id}`} className="bb-btn bb-btn-outline bb-btn-sm">
                      Open Result
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'guardian' && (
        <section className="bb-card bb-form-stack">
          <div className="bb-drawer-header">
            <h2>Quick Mid-Month Meter Check</h2>
            <Link to="/guardian" className="bb-btn bb-btn-outline bb-btn-sm">
              Open Full Meter Scanner
            </Link>
          </div>

          <div className="bb-form-grid">
            <label className="bb-field">
              <span>Last Closing Reading</span>
              <input
                type="number"
                value={prevRead}
                onChange={(e) => setPrevRead(e.target.value)}
                className="bb-input"
              />
            </label>
            <label className="bb-field">
              <span>Today&apos;s Reading</span>
              <input
                type="number"
                value={currRead}
                onChange={(e) => setCurrRead(e.target.value)}
                className="bb-input"
              />
            </label>
          </div>

          <div className="bb-kpi-grid-3">
            <div className="bb-kpi-box">
              <span>Used So Far</span>
              <strong>{guardianUnits} units</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Left to Next Slab</span>
              <strong className="bb-slab-num">
                {guardianLeft.unitsLeft !== null ? `${guardianLeft.unitsLeft} units` : 'Top slab'}
              </strong>
            </div>
            <div className="bb-kpi-box">
              <span>Next Slab At</span>
              <strong>{guardianLeft.nextSlabAt ? `${guardianLeft.nextSlabAt} u` : '—'}</strong>
            </div>
          </div>

          {guardianCliff && (
            <div className={`bb-cliff-box is-${guardianCliff.level}`}>
              <strong>{guardianCliff.thresholdUnits}-Unit Cliff:</strong> {guardianCliff.message}
            </div>
          )}
        </section>
      )}

      {activeTab === 'plan' && (
        <section className="bb-card bb-form-stack">
          <div className="bb-drawer-header">
            <h2>Savings Plans ({store.plans.length})</h2>
            <Link to={`/plan/${latestBill?.id ?? ''}`} className="bb-btn bb-btn-primary bb-btn-sm">
              Create / Edit Savings Plan
            </Link>
          </div>

          {store.plans.length === 0 ? (
            <p className="bb-info-note">
              No saved plans yet. Open Savings Plan to set a unit target and tune appliance hours.
            </p>
          ) : (
            <div className="bb-qa-grid">
              {store.plans.map((p) => (
                <div key={p.id} className="bb-qa-border">
                  <strong>Target: {p.unitTarget} units/month</strong>
                  <p style={{ margin: '0.25rem 0 0' }}>
                    Est. saving: <strong className="bb-money">Rs {p.savedRs.toLocaleString('en-PK')}/mo</strong>
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'solar' && (
        <section className="bb-card bb-form-stack">
          <div className="bb-drawer-header">
            <h2>Solar 2026 Sizing Snapshot</h2>
            <Link to="/solar" className="bb-btn bb-btn-primary bb-btn-sm">
              Open Full Solar Simulator
            </Link>
          </div>
          <div className="bb-kpi-grid-3">
            <div className="bb-kpi-box">
              <span>Recommended Size</span>
              <strong>{solarSummary.recommendedKw} kW</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Export Credit</span>
              <strong>Rs {solarSummary.exportRateRs}/unit</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Est. Hybrid Saving</span>
              <strong className="bb-money">
                Rs {solarSummary.hybridMonthlySavingRs.toLocaleString('en-PK')}/mo
              </strong>
            </div>
          </div>
          <p className="bb-info-note">{solarSummary.recommendationReason}</p>
        </section>
      )}

      {activeTab === 'settings' && (
        <div className="bb-form-stack">
          <section className="bb-card bb-form-stack">
            <h2>Display &amp; Language Settings</h2>
            <div className="bb-form-grid">
              <label className="bb-field">
                <span>Preferred Language</span>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as LaunchLanguage)}
                  className="bb-input"
                >
                  <option value="ur">اردو (Urdu)</option>
                  <option value="ro">Roman Urdu</option>
                  <option value="pa">پنجابی (Shahmukhi)</option>
                  <option value="pa-ro">Punjabi (Roman)</option>
                  <option value="en">English</option>
                </select>
              </label>

              <div className="bb-field">
                <span>Accessibility</span>
                <button
                  type="button"
                  onClick={toggleBigText}
                  aria-pressed={bigText}
                  className={`bb-a11y-btn ${bigText ? 'is-active' : ''}`}
                >
                  A+ Big Text Mode: {bigText ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </div>
          </section>

          <section className="bb-card bb-form-stack">
            <div className="bb-drawer-header">
              <h2>Reminders ({store.reminders.length})</h2>
              <div className="bb-action-bar">
                <button type="button" className="bb-btn bb-btn-outline bb-btn-sm" onClick={handleAddReminder}>
                  + Add Reminder
                </button>
                {latestBill && (
                  <button
                    type="button"
                    className="bb-btn bb-btn-teal bb-btn-sm"
                    onClick={() => downloadReminderIcs(latestBill)}
                  >
                    Download .ics
                  </button>
                )}
              </div>
            </div>

            {store.reminders.length === 0 ? (
              <p className="bb-info-note">No reminders yet. Add a due-date alert above.</p>
            ) : (
              <div className="bb-qa-grid">
                {store.reminders.map((rem) => (
                  <label key={rem.id} className="bb-checkbox-row bb-qa-border">
                    <input
                      type="checkbox"
                      checked={rem.done}
                      onChange={() => toggleReminder(rem.id)}
                    />
                    <span style={{ textDecoration: rem.done ? 'line-through' : 'none' }}>
                      {rem.label}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="bb-form-stack">
          <form onSubmit={handleSaveName} className="bb-card bb-form-stack">
            <h2>Account Profile</h2>
            <div className="bb-form-grid">
              <label className="bb-field">
                <span>Display Name</span>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="bb-input"
                />
              </label>
              <label className="bb-field">
                <span>Email</span>
                <input type="email" disabled value={session.email} className="bb-input" />
              </label>
            </div>
            <small className="bb-info-note">
              Role: {session.role} · Member since:{' '}
              {accountRecord?.createdAt.slice(0, 10) ?? session.loggedInAt.slice(0, 10)}
            </small>
            <div>
              <button type="submit" className="bb-btn bb-btn-primary bb-btn-sm">
                Save Name
              </button>
            </div>
          </form>

          <form onSubmit={(e) => void handleChangeEmail(e)} className="bb-card bb-form-stack">
            <h2>Change Email</h2>
            {emailMsg && (
              <div className={`bb-alert ${emailMsg.ok ? 'bb-alert-green' : 'bb-alert-danger'}`}>
                {emailMsg.text}
              </div>
            )}
            <div className="bb-form-grid">
              <label className="bb-field">
                <span>Current Email</span>
                <input type="email" disabled value={session.email} className="bb-input" />
              </label>
              <label className="bb-field">
                <span>New Email</span>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="new@email.com"
                  className="bb-input"
                />
              </label>
              <label className="bb-field">
                <span>Current Password (to confirm)</span>
                <input
                  type="password"
                  required
                  value={emailPw}
                  onChange={(e) => setEmailPw(e.target.value)}
                  className="bb-input"
                />
              </label>
            </div>
            <div>
              <button type="submit" className="bb-btn bb-btn-primary">
                Update Email
              </button>
            </div>
          </form>

          <form onSubmit={(e) => void handleChangePw(e)} className="bb-card bb-form-stack">
            <div className="bb-drawer-header">
              <h2>Password &amp; Security</h2>
              <button
                type="button"
                className="bb-btn bb-btn-outline bb-btn-sm"
                onClick={() => setShowPwMeta((v) => !v)}
              >
                {showPwMeta ? 'Hide Security Details' : 'View Password Status'}
              </button>
            </div>

            {showPwMeta && (
              <div className="bb-alert bb-alert-teal">
                Passwords are never stored in plaintext. Local SHA-256 digest prefix:{' '}
                <code>{accountRecord?.passwordHash.slice(0, 14) ?? '—'}…</code>
              </div>
            )}

            {pwMsg && (
              <div className={`bb-alert ${pwMsg.ok ? 'bb-alert-green' : 'bb-alert-danger'}`}>
                {pwMsg.text}
              </div>
            )}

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
            <div className="bb-form-grid">
              <label className="bb-field">
                <span>New Password (min 8 chars)</span>
                <input
                  type="password"
                  required
                  minLength={8}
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
                  minLength={8}
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  className="bb-input"
                />
              </label>
            </div>
            <div>
              <button type="submit" className="bb-btn bb-btn-primary">
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
