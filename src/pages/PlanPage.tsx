import { useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  loadStore,
  recordPlanAnalytics,
  saveStore,
  type ApplianceUsageItem,
  type SavingsPlan,
} from '../lib/store';
import { calculateBill } from '../lib/tariff';

interface AppliancePreset {
  name: string;
  watts: number;
  defaultHours: number;
}

const APPLIANCE_PRESETS: AppliancePreset[] = [
  { name: 'Inverter AC (1.5 Ton)', watts: 1200, defaultHours: 8 },
  { name: 'Refrigerator (24h duty)', watts: 150, defaultHours: 10 },
  { name: 'Ceiling Fan', watts: 75, defaultHours: 12 },
  { name: 'Water Pump / Motor', watts: 750, defaultHours: 1 },
  { name: 'Electric Iron', watts: 1000, defaultHours: 0.5 },
  { name: 'LED TV', watts: 100, defaultHours: 4 },
];

export default function PlanPage() {
  const { billId } = useParams<{ billId: string }>();
  const [store, setStore] = useState(() => loadStore());

  const bill =
    store.bills.find((b) => b.id === billId) ??
    store.admin.sampleBills.find((b) => b.id === billId) ??
    store.bills[0] ??
    store.admin.sampleBills[0];

  const defaultTarget =
    bill.units > 200 && bill.units <= 260
      ? 200
      : bill.units > 300
        ? Math.max(200, bill.units - (bill.units % 100 || 50))
        : Math.max(80, Math.round(bill.units * 0.85));

  const [unitTarget, setUnitTarget] = useState<string>(String(defaultTarget));
  const [hoursMap, setHoursMap] = useState<Record<string, number>>(() =>
    Object.fromEntries(APPLIANCE_PRESETS.map((p) => [p.name, p.defaultHours]))
  );
  const [checkinUnits, setCheckinUnits] = useState<string>(String(Math.round(defaultTarget * 0.5)));
  const [savedMsg, setSavedMsg] = useState<string>('');

  const targetNum = Math.max(10, Math.round(Number(unitTarget) || defaultTarget));

  const currentComputed = useMemo(
    () =>
      calculateBill(
        {
          units: bill.units,
          category: bill.category,
          sanctionedLoadKw: bill.sanctionedLoadKw,
          isFiler: bill.isFiler,
          phase: bill.phase,
        },
        store.tariff
      ),
    [bill, store.tariff]
  );

  const targetComputed = useMemo(
    () =>
      calculateBill(
        {
          units: targetNum,
          category: targetNum <= 200 && bill.category === 'protected' ? 'protected' : bill.category,
          sanctionedLoadKw: bill.sanctionedLoadKw,
          isFiler: bill.isFiler,
          phase: bill.phase,
        },
        store.tariff
      ),
    [targetNum, bill, store.tariff]
  );

  const monthlySavedRs = Math.max(0, currentComputed.total - targetComputed.total);
  const ratePerUnit =
    currentComputed.effectiveRatePerUnit > 0
      ? currentComputed.effectiveRatePerUnit
      : currentComputed.slabRatePerUnit;

  const applianceRows: (ApplianceUsageItem & { unitsPerHour: number; rsPerMonth: number })[] =
    useMemo(() => {
      return APPLIANCE_PRESETS.map((preset) => {
        const hrs = Math.max(0, hoursMap[preset.name] ?? preset.defaultHours);
        const unitsPerHour = +(preset.watts / 1000).toFixed(3);
        const estimatedUnits = Math.round(unitsPerHour * hrs * 30);
        const rsPerMonth = Math.round(estimatedUnits * ratePerUnit);
        return {
          name: preset.name,
          watts: preset.watts,
          hoursPerDay: hrs,
          daysPerMonth: 30,
          estimatedUnits,
          unitsPerHour,
          rsPerMonth,
        };
      });
    }, [hoursMap, ratePerUnit]);

  const totalApplianceUnits = applianceRows.reduce((s, r) => s + r.estimatedUnits, 0);

  const handleSavePlan = (e: FormEvent) => {
    e.preventDefault();
    const current = loadStore();
    const newPlan: SavingsPlan = {
      id: `plan-${Date.now()}`,
      billId: bill.id,
      unitTarget: targetNum,
      applianceBreakdown: applianceRows.map(({ name, watts, hoursPerDay, daysPerMonth, estimatedUnits }) => ({
        name,
        watts,
        hoursPerDay,
        daysPerMonth,
        estimatedUnits,
      })),
      monthlyCheckins: [
        {
          date: new Date().toISOString().slice(0, 10),
          unitsUsed: Math.max(0, Math.round(Number(checkinUnits) || 0)),
          note: `Target ${targetNum}u check-in`,
        },
      ],
      savedRs: monthlySavedRs,
      createdAt: new Date().toISOString(),
    };

    const nextStore = {
      ...current,
      plans: [newPlan, ...current.plans],
      users: {
        ...current.users,
        streakMonths: current.users.streakMonths + 1,
      },
    };
    saveStore(nextStore);
    recordPlanAnalytics();
    setStore(loadStore());
    setSavedMsg(`Plan saved! Target ${targetNum} units saves ~Rs ${monthlySavedRs.toLocaleString('en-PK')}/month.`);
  };

  const latestActualUnits = store.midmonth[0]?.unitsSoFar ?? bill.units;
  const maxCompare = Math.max(targetNum, latestActualUnits, 100);

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>📉 Savings Plan — {bill.label}</h1>
        <p>
          Set your unit target (stay under 200 or next slab down), tune appliances, and track monthly check-ins.
        </p>
      </div>

      <section className="bb-kpi-grid-3">
        <div className="bb-card bb-kpi-box">
          <span>Current Bill ({bill.units}u)</span>
          <strong>Rs {currentComputed.total.toLocaleString('en-PK')}</strong>
        </div>
        <div className="bb-card bb-kpi-box">
          <span>Target Bill ({targetNum}u)</span>
          <strong className="bb-slab-num">Rs {targetComputed.total.toLocaleString('en-PK')}</strong>
        </div>
        <div className="bb-card bb-kpi-box">
          <span>Estimated Monthly Saving</span>
          <strong>Rs {monthlySavedRs.toLocaleString('en-PK')}</strong>
          <small>🔥 Streak: {store.users.streakMonths} month(s)</small>
        </div>
      </section>

      <div className="bb-two-col">
        <form onSubmit={handleSavePlan} className="bb-card bb-form-stack">
          <h2>🎯 Unit Target &amp; Monthly Check-In</h2>
          <label className="bb-field">
            <span>Next Month Unit Target (kWh)</span>
            <input
              type="number"
              min={10}
              max={2000}
              value={unitTarget}
              onChange={(e) => setUnitTarget(e.target.value)}
              className="bb-input"
            />
          </label>

          <label className="bb-field">
            <span>Mid-Month Actual Units Used So Far</span>
            <input
              type="number"
              min={0}
              value={checkinUnits}
              onChange={(e) => setCheckinUnits(e.target.value)}
              className="bb-input"
            />
          </label>

          <button type="submit" className="bb-btn bb-btn-primary">
            💾 Save Savings Plan &amp; Increment Streak
          </button>

          {savedMsg && <div className="bb-alert bb-alert-green">✅ {savedMsg}</div>}
        </form>

        <section className="bb-card bb-form-stack">
          <h2>📊 Plan vs Actual Units</h2>
          <div className="bb-bars-list">
            <div className="bb-bar-row">
              <div className="bb-bar-head">
                <span>Target Plan</span>
                <strong>{targetNum} units</strong>
              </div>
              <div className="bb-bar-track">
                <div
                  className="bb-bar-fill"
                  style={{ width: `${Math.round((targetNum / maxCompare) * 100)}%`, backgroundColor: '#0f5132' }}
                />
              </div>
            </div>
            <div className="bb-bar-row">
              <div className="bb-bar-head">
                <span>Latest Actual / Mid-Month</span>
                <strong>{latestActualUnits} units</strong>
              </div>
              <div className="bb-bar-track">
                <div
                  className="bb-bar-fill"
                  style={{ width: `${Math.round((latestActualUnits / maxCompare) * 100)}%`, backgroundColor: '#f59e0b' }}
                />
              </div>
            </div>
          </div>
          <small>
            Effective rate used for appliance costs: Rs {ratePerUnit.toFixed(2)}/unit (from active NEPRA tariff table).
          </small>
        </section>
      </div>

      <section className="bb-card">
        <h2>🔌 Appliance Cost Finder (Watts → Units/hr → Rs/Month)</h2>
        <div className="bb-appliance-table">
          {applianceRows.map((row) => (
            <div key={row.name} className="bb-appliance-edit-row">
              <div>
                <strong>{row.name}</strong>
                <small>
                  {' '}
                  · {row.watts}W ({row.unitsPerHour} u/hr)
                </small>
              </div>
              <label className="bb-hours-input">
                <span>Hrs/day:</span>
                <input
                  type="number"
                  min={0}
                  max={24}
                  step={0.5}
                  value={row.hoursPerDay}
                  onChange={(e) =>
                    setHoursMap((prev) => ({
                      ...prev,
                      [row.name]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="bb-input"
                />
              </label>
              <div className="bb-appliance-cost">
                <strong>{row.estimatedUnits} u/mo</strong> · Rs {row.rsPerMonth.toLocaleString('en-PK')}
              </div>
            </div>
          ))}
        </div>
        <div className="bb-breakdown-total" style={{ marginTop: '0.75rem' }}>
          <span>Total Estimated Appliance Usage</span>
          <strong>{totalApplianceUnits} units/month</strong>
        </div>
      </section>

      <div className="bb-bottom-nav-actions">
        <Link to={`/result/${bill.id}`} className="bb-btn bb-btn-outline">
          ← Back to Bill Result
        </Link>
        <Link to="/guardian" className="bb-btn bb-btn-teal">
          🛡️ Mid-Month Meter Check
        </Link>
      </div>
    </div>
  );
}
