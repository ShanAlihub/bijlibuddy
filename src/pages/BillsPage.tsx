import { useMemo, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { exportBillsJson, importBillsJson, loadStore, resetStore } from '../lib/store';
import { calculateBill } from '../lib/tariff';

export default function BillsPage() {
  const [store, setStore] = useState(() => loadStore());
  const [statusMsg, setStatusMsg] = useState<string>('');

  const billsWithLiveHisab = useMemo(() => {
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
      const asUnprotected = calculateBill(
        {
          units: bill.units,
          category: 'unprotected',
          sanctionedLoadKw: bill.sanctionedLoadKw,
          isFiler: bill.isFiler,
          phase: bill.phase,
        },
        store.tariff
      );
      const savedVsUnprotected = Math.max(0, asUnprotected.total - charges.total);
      return { ...bill, charges, total: charges.total, savedVsUnprotected };
    });
  }, [store.bills, store.tariff]);

  const totalSavedRs = useMemo(() => {
    const protectedSavings = billsWithLiveHisab.reduce(
      (sum, b) => sum + b.savedVsUnprotected,
      0
    );
    const planSavings = store.plans.reduce((sum, p) => sum + p.savedRs, 0);
    return protectedSavings + planSavings;
  }, [billsWithLiveHisab, store.plans]);

  const maxUnits = Math.max(100, ...billsWithLiveHisab.map((b) => b.units));

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>📊 My Bills — Monthly Dashboard</h1>
        <p>
          Monthly management loop: track every checked bill, protected streak, and cumulative rupees saved.
        </p>
      </div>

      <section className="bb-kpi-grid-3">
        <div className="bb-card bb-kpi-box">
          <span>Bills Checked</span>
          <strong>{billsWithLiveHisab.length}</strong>
        </div>
        <div className="bb-card bb-kpi-box">
          <span>Estimated Rupees Saved</span>
          <strong className="bb-slab-num">Rs {totalSavedRs.toLocaleString('en-PK')}</strong>
          <small>Protected rate + savings plan vs unprotected baseline</small>
        </div>
        <div className="bb-card bb-kpi-box">
          <span>Monthly Check Streak</span>
          <strong>🔥 {store.users.streakMonths} month(s)</strong>
          <small>{store.users.proUnlocked ? 'Pro Plan Unlocked' : 'Invite a friend to unlock Pro'}</small>
        </div>
      </section>

      <div className="bb-alert bb-alert-teal">
        📅 <strong>Re-check next month:</strong> Check your meter on the 20th via{' '}
        <Link to="/guardian">Protected Guardian</Link> and re-scan your new bill next cycle to keep your streak alive!{' '}
        <Link to="/invite">Invite a friend →</Link>
      </div>

      <div className="bb-action-bar">
        <button
          type="button"
          className="bb-btn bb-btn-primary"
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
          ⬇️ Export Bills JSON
        </button>

        <label className="bb-btn bb-btn-teal">
          ⬆️ Import Bills JSON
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
          className="bb-btn bb-btn-outline"
          onClick={() => {
            const fresh = resetStore();
            setStore(fresh);
            setStatusMsg('All user bills, plans, check-ins, and reminders cleared from localStorage.');
          }}
        >
          🗑️ Clear All My Local Data
        </button>
      </div>

      {statusMsg && <div className="bb-alert bb-alert-green">{statusMsg}</div>}

      <section className="bb-card">
        <h2>📈 Month-on-Month Units Chart</h2>
        <div className="bb-mom-chart" role="img" aria-label="Month-on-month units bar chart">
          {billsWithLiveHisab.map((b) => {
            const heightPct = Math.max(10, Math.round((b.units / maxUnits) * 100));
            return (
              <Link key={b.id} to={`/result/${b.id}`} className="bb-mom-col">
                <span className="bb-mom-val">{b.units}u</span>
                <div className="bb-mom-bar-wrap">
                  <div
                    className={`bb-mom-bar ${b.charges.effectiveCategory === 'protected' ? 'is-prot' : ''}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="bb-mom-lbl">{b.month}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="bb-section">
        <h2 className="bb-section-title">🧾 Checked Bills History</h2>
        <div className="bb-qa-grid">
          {billsWithLiveHisab.map((bill) => (
            <article key={bill.id} className="bb-card bb-sample-card">
              <div className="bb-sample-top">
                <span className="bb-source-badge">source: {bill.source}</span>
                <span className="bb-source-badge">{bill.charges.effectiveCategory}</span>
                {bill.isEstimatedReading && <span className="bb-flag-badge">Estimated ("E")</span>}
              </div>
              <h3>{bill.label}</h3>
              <div className="bb-sample-stats">
                <span>Month: {bill.month}</span>
                <span>{bill.units} units</span>
                <strong>Rs {bill.total.toLocaleString('en-PK')}</strong>
              </div>
              <div className="bb-action-bar">
                <Link to={`/result/${bill.id}`} className="bb-btn bb-btn-primary">
                  ⚡ Open Result
                </Link>
                <Link to={`/plan/${bill.id}`} className="bb-btn bb-btn-outline">
                  📉 Savings Plan
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
