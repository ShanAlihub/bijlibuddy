import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadStore } from '../lib/store';
import { computeSolarAnalysis } from '../lib/solar';
import { calculateBill, cliffWarning, protectedStatusDetail } from '../lib/tariff';

type CalcTab = 'units-price' | 'why-high' | 'cliff' | 'solar';

const fmt = (n: number) => `Rs ${Math.round(n).toLocaleString('en-PK')}`;

export default function CalculatorsPage() {
  const store = loadStore();
  const [tab, setTab] = useState<CalcTab>('units-price');

  // Units x price
  const [upUnits, setUpUnits] = useState('250');
  const [upRate, setUpRate] = useState('33.10');
  const upResult = useMemo(() => {
    const u = Math.max(0, Math.round(Number(upUnits) || 0));
    const r = Math.max(0, Number(upRate) || 0);
    const real = calculateBill(
      { units: u, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
      store.tariff
    );
    return { u, r, simple: u * r, real };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upUnits, upRate]);

  const cliffNums = useMemo(() => {
    const bill = (units: number, category: 'protected' | 'unprotected') =>
      calculateBill(
        { units, category, sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
        store.tariff
      ).total;
    return {
      c200: bill(200, 'protected'),
      c201: bill(201, 'unprotected'),
      c300: bill(300, 'unprotected'),
      c301: bill(301, 'unprotected'),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Why high
  const [whUnits, setWhUnits] = useState('320');
  const [whPrev, setWhPrev] = useState('195');
  const [whEst, setWhEst] = useState(false);
  const [whDays, setWhDays] = useState('30');
  const whResult = useMemo(() => {
    const u = Math.max(0, Math.round(Number(whUnits) || 0));
    const prev = Math.max(0, Math.round(Number(whPrev) || 0));
    const days = Math.max(1, Math.round(Number(whDays) || 30));
    const bill = calculateBill(
      { units: u, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
      store.tariff
    );
    const prevBill = calculateBill(
      { units: prev, category: prev <= 200 ? 'protected' : 'unprotected', sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
      store.tariff
    );
    const cliff = cliffWarning(u, 'unprotected', false, store.tariff, 1);
    const prot = protectedStatusDetail([prev, u, u, u, u, u]);
    const causes: string[] = [];
    if (prev <= 200 && u > 200) {
      causes.push(
        `Protected status kho diya: pichle month ${prev} units (protected) thay, is month ${u} — ab unprotected rate lag raha hai. Sirf rate ke farq se bill ${fmt(bill.total - prevBill.total)} zyada. Wapas milne ke liye lagatar 6 months ≤ 200 units chahiye.`
      );
    }
    if (u === 301 || (u > 300 && u < 310)) {
      causes.push(
        `301-unit slab jump: 300 units par ${fmt(cliffNums.c300)}, 301 par ${fmt(cliffNums.c301)} — 1 unit ka farq, ${fmt(cliffNums.c301 - cliffNums.c300)} zyada, kyun ke slab rate poori units par lagta hai.`
      );
    }
    if (whEst) {
      causes.push(
        'Estimated reading ("E"): bill andaze par bana hai, asal use par nahi. Meter ki dated photo le kar 118 par revised bill mangwayein — 15 working days mein milna chahiye.'
      );
    }
    if (days > 30) {
      causes.push(
        `Lamba month: reading ${days} din ki hai (NEPRA rule: 30 din ya kam). ${days - 30} din ki extra units is bill mein aa gayi hain — 118 par complaint karein.`
      );
    }
    if (causes.length === 0) {
      causes.push(
        `Koi slab jump ya status change nahi — bill ${fmt(bill.total)} sirf units (${u}) aur rate ki wajah se hai. Agle month bachane ke liye Savings Plan dekhein.`
      );
    }
    return { u, prev, days, bill, prevBill, cliff, prot, causes };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [whUnits, whPrev, whEst, whDays]);

  // Solar payback
  const [solarUnits, setSolarUnits] = useState('400');
  const solar = useMemo(() => {
    const u = Math.max(50, Math.round(Number(solarUnits) || 300));
    return computeSolarAnalysis(u, null, store.tariff);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solarUnits]);

  const tabs: { id: CalcTab; label: string }[] = [
    { id: 'units-price', label: 'Units × Price' },
    { id: 'why-high', label: 'Bill Zyada Kyun?' },
    { id: 'cliff', label: '200 vs 201 Cliff' },
    { id: 'solar', label: 'Solar Payback' },
  ];

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>🧮 Bill Calculators</h1>
        <p>Exact NEPRA hisab — koi andaza nahi. Har figure S.R.O. 279(I)/2026 ke mutabiq.</p>
      </div>

      <div className="bb-tabs" role="tablist" aria-label="Calculators">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`bb-tab-btn ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'units-price' && (
        <section className="bb-card bb-form-stack">
          <h2>Units × Price Calculator</h2>
          <div className="bb-form-grid">
            <label className="bb-field">
              <span>Units</span>
              <input type="number" min={0} value={upUnits} onChange={(e) => setUpUnits(e.target.value)} className="bb-input" />
            </label>
            <label className="bb-field">
              <span>Per-unit price (Rs)</span>
              <input type="number" step="0.01" min={0} value={upRate} onChange={(e) => setUpRate(e.target.value)} className="bb-input" />
            </label>
          </div>
          <div className="bb-kpi-grid-3">
            <div className="bb-kpi-box">
              <span>Simple multiply</span>
              <strong className="bb-money">{fmt(upResult.simple)}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Real bill (all charges, 1 kW filer)</span>
              <strong className="bb-money">{fmt(upResult.real.total)}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Effective rate / unit</span>
              <strong>{fmt(upResult.real.effectiveRatePerUnit)}/u</strong>
            </div>
          </div>
          <p className="bb-info-note">
            Simple multiply sirf bijli ki qeemat hai. Asal bill mein FCA, QTA, surcharge, fixed
            charge aur 18% GST bhi lagta hai — is liye real bill hamesha zyada hota hai. Poora
            line-by-line hisab: <Link to="/upload">bill upload karein</Link>.
          </p>
        </section>
      )}

      {tab === 'why-high' && (
        <section className="bb-card bb-form-stack">
          <h2>Bill Zyada Kyun Aaya?</h2>
          <div className="bb-form-grid">
            <label className="bb-field">
              <span>Is month units</span>
              <input type="number" min={0} value={whUnits} onChange={(e) => setWhUnits(e.target.value)} className="bb-input" />
            </label>
            <label className="bb-field">
              <span>Pichle month units</span>
              <input type="number" min={0} value={whPrev} onChange={(e) => setWhPrev(e.target.value)} className="bb-input" />
            </label>
            <label className="bb-field">
              <span>Reading days (bill par dekhein)</span>
              <input type="number" min={1} value={whDays} onChange={(e) => setWhDays(e.target.value)} className="bb-input" />
            </label>
            <label className="bb-checkbox-row">
              <input type="checkbox" checked={whEst} onChange={(e) => setWhEst(e.target.checked)} />
              <span>Bill par &quot;E&quot; (Estimated) likha hai</span>
            </label>
          </div>
          <div className="bb-kpi-grid-3">
            <div className="bb-kpi-box">
              <span>Is month bill</span>
              <strong className="bb-money">{fmt(whResult.bill.total)}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Pichle month bill</span>
              <strong className="bb-money">{fmt(whResult.prevBill.total)}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Farq</span>
              <strong className="bb-money">{fmt(whResult.bill.total - whResult.prevBill.total)}</strong>
            </div>
          </div>
          <h3>Wajah</h3>
          <ul>
            {whResult.causes.map((c) => (
              <li key={c.slice(0, 40)}>{c}</li>
            ))}
          </ul>
          <div className="bb-action-bar">
            <Link to="/plan" className="bb-btn bb-btn-primary bb-btn-sm">
              Agle month bachane ka plan →
            </Link>
            <Link to="/complaints" className="bb-btn bb-btn-outline bb-btn-sm">
              Complaint karein →
            </Link>
          </div>
        </section>
      )}

      {tab === 'cliff' && (
        <section className="bb-card bb-form-stack">
          <h2>200 vs 201 — Protected Cliff</h2>
          <div className="bb-kpi-grid-3">
            <div className="bb-kpi-box">
              <span>Protected 200 units</span>
              <strong className="bb-money">{fmt(cliffNums.c200)}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Unprotected 201 units</span>
              <strong className="bb-money">{fmt(cliffNums.c201)}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>1 unit ka farq</span>
              <strong className="bb-money">{fmt(cliffNums.c201 - cliffNums.c200)}</strong>
            </div>
          </div>
          <p>
            1 extra unit protected rate tor deta hai — aur wapas milne ke liye lagatar 6 months
            ≤ 200 units chahiye. (1 kW, filer, current tariff.)
          </p>
          <h2>300 vs 301 — Slab Jump</h2>
          <div className="bb-kpi-grid-3">
            <div className="bb-kpi-box">
              <span>300 units</span>
              <strong className="bb-money">{fmt(cliffNums.c300)}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>301 units</span>
              <strong className="bb-money">{fmt(cliffNums.c301)}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>1 unit ka farq</span>
              <strong className="bb-money">{fmt(cliffNums.c301 - cliffNums.c300)}</strong>
            </div>
          </div>
          <p>
            Slab rate poori units par lagta hai, sirf extra unit par nahi — is liye 1 unit se
            bill {fmt(cliffNums.c301 - cliffNums.c300)} barh jata hai.
          </p>
          <div className="bb-action-bar">
            <Link to="/guardian" className="bb-btn bb-btn-primary bb-btn-sm">
              Guardian se mid-month check →
            </Link>
          </div>
        </section>
      )}

      {tab === 'solar' && (
        <section className="bb-card bb-form-stack">
          <h2>Solar Payback Estimator</h2>
          <label className="bb-field">
            <span>Monthly units (aap ke bill se)</span>
            <input type="number" min={50} value={solarUnits} onChange={(e) => setSolarUnits(e.target.value)} className="bb-input" />
          </label>
          <div className="bb-kpi-grid-3">
            <div className="bb-kpi-box">
              <span>Recommended size</span>
              <strong>{solar.recommendedKw} kW</strong>
            </div>
            <div className="bb-kpi-box">
              <span>On-grid cost (est.)</span>
              <strong className="bb-money">
                {fmt(solar.gridTiedCostLowRs)} – {fmt(solar.gridTiedCostHighRs)}
              </strong>
            </div>
            <div className="bb-kpi-box">
              <span>Monthly saving (est.)</span>
              <strong className="bb-money">{fmt(solar.gridTiedMonthlySavingRs)}/mo</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Payback — on-grid</span>
              <strong>{solar.gridTiedPaybackYears}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Payback — hybrid battery</span>
              <strong>{solar.hybridPaybackYears}</strong>
            </div>
            <div className="bb-kpi-box">
              <span>Export credit</span>
              <strong>Rs {solar.exportRateRs}/unit</strong>
            </div>
          </div>
          <p>{solar.recommendationReason}</p>
          <p className="bb-info-note">
            Yeh estimates hain (5 kW on-grid ≈ Rs 6–9 lakh, payback ~3–4 saal). Asal quote ke
            liye 2–3 written quotes lein. Poora simulator: <Link to="/solar">Solar 2026 →</Link>
          </p>
        </section>
      )}
    </div>
  );
}
