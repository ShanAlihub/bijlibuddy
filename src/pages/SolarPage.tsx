import { useMemo, useState } from 'react';
import {
  SOLAR_LOAD_SHIFT_PLAN,
  computeSolarAnalysis,
  evaluateVendorQuote,
} from '../lib/solar';
import { loadStore, recordSolarQuoteAnalytics } from '../lib/store';

export default function SolarPage() {
  const store = loadStore();
  const [selectedBillId, setSelectedBillId] = useState<string>(
    store.bills[0]?.id ?? store.admin.sampleBills[0]?.id ?? ''
  );

  const selectedBill =
    store.bills.find((b) => b.id === selectedBillId) ?? store.admin.sampleBills[0] ?? null;

  const [customUnits, setCustomUnits] = useState<string>(
    String(selectedBill?.units ?? 320)
  );
  const [vendorTotalRs, setVendorTotalRs] = useState<string>('750000');
  const [vendorKw, setVendorKw] = useState<string>('5');
  const [vendorBatteryRs, setVendorBatteryRs] = useState<string>('0');
  const [savedNotice, setSavedNotice] = useState<string>('');

  const monthlyUnits = Math.max(50, Math.round(Number(customUnits) || 320));

  const analysis = useMemo(
    () => computeSolarAnalysis(monthlyUnits, selectedBill, store.tariff),
    [monthlyUnits, selectedBill, store.tariff]
  );

  const quoteVerdict = useMemo(
    () =>
      evaluateVendorQuote(
        Number(vendorTotalRs) || 0,
        Number(vendorKw) || 1,
        Number(vendorBatteryRs) || 0
      ),
    [vendorTotalRs, vendorKw, vendorBatteryRs]
  );

  const handleSaveQuote = () => {
    recordSolarQuoteAnalytics();
    setSavedNotice(
      `Solar estimate (${analysis.recommendedKw} kW · ${analysis.recommendation}) logged. Remember: get 2–3 written quotes before buying!`
    );
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>Solar 2026 Simulator (Net Billing)</h1>
        <p>
          Sized on your monthly units under S.R.O. 251(I)/2026: Rs 8.13/unit export credit vs Rs 37–55/unit grid import.
        </p>
      </div>

      <details className="bb-details-card">
        <summary className="bb-details-summary">
          <span>2026 Net Billing Rules &amp; Estimate Notice</span>
          <span className="bb-source-badge">S.R.O. 251(I)/2026</span>
        </summary>
        <div className="bb-details-body">
          <span>
            <strong>Estimates only:</strong> 1 kW ≈ 120–150 units/month; 5 kW on-grid ≈ Rs 6–9 lakh. Always get 2–3 written installer quotes.
          </span>
          <span>
            <strong>Prosumer rules:</strong> New contracts run 5 years; capacity cannot exceed sanctioned load; agreements signed before 9 Feb 2026 keep prior terms until expiry.
          </span>
        </div>
      </details>

      <section className="bb-card bb-form-grid">
        <label className="bb-field">
          <span>Base on Checked Bill</span>
          <select
            value={selectedBillId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedBillId(id);
              const found = store.bills.find((b) => b.id === id);
              if (found) setCustomUnits(String(found.units));
            }}
            className="bb-input"
          >
            {store.bills.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label} — {b.units} units (Rs {b.total.toLocaleString('en-PK')})
              </option>
            ))}
          </select>
        </label>

        <label className="bb-field">
          <span>Monthly Units (kWh)</span>
          <input
            type="number"
            min={50}
            max={3000}
            value={customUnits}
            onChange={(e) => setCustomUnits(e.target.value)}
            className="bb-input"
          />
        </label>
      </section>

      <section className="bb-kpi-grid-3">
        <div className="bb-card bb-kpi-box">
          <span>Recommended Size (Estimate)</span>
          <strong>{analysis.recommendedKw} kW</strong>
          <small>{analysis.minGenUnits}–{analysis.maxGenUnits} units/month</small>
        </div>
        <div className="bb-card bb-kpi-box">
          <span>Export vs Import (2026 Rule)</span>
          <strong className="bb-money">Rs {analysis.exportRateRs} vs {analysis.importRangeLabel}</strong>
          <small>NEPRA S.R.O. 1501(I)/2026 · Your bill rate: Rs {analysis.importRateRs.toFixed(2)}/unit</small>
        </div>
        <div className="bb-card bb-kpi-box">
          <span>Best Strategy (Estimate)</span>
          <strong className="bb-slab-num">
            {analysis.recommendation === 'hybrid-battery' ? 'Hybrid + Battery' : 'Lean Grid-Tied + Shift'}
          </strong>
          <small>{analysis.recommendationReason}</small>
        </div>
      </section>

      {/* Battery vs Grid-Tied ROI Comparison */}
      <section className="bb-card">
        <h2>🔋 Battery vs Grid-Tied ROI Comparison (Estimates)</h2>
        <div className="bb-two-col">
          <div className="bb-qa-border">
            <h3>Grid-Tied (No Battery)</h3>
            <p>
              Cost range (estimate):{' '}
              <strong>
                Rs {(analysis.gridTiedCostLowRs / 100000).toFixed(1)}–
                {(analysis.gridTiedCostHighRs / 100000).toFixed(1)} lakh
              </strong>
            </p>
            <p>
              Estimated monthly saving: <strong>Rs {analysis.gridTiedMonthlySavingRs.toLocaleString('en-PK')}</strong>
            </p>
            <p>
              Estimated payback: <strong>{analysis.gridTiedPaybackYears}</strong>
            </p>
          </div>

          <div className="bb-qa-border">
            <h3>Hybrid (With LiFePO4 Battery)</h3>
            <p>
              Cost range (estimate):{' '}
              <strong>
                Rs {(analysis.hybridBatteryCostLowRs / 100000).toFixed(1)}–
                {(analysis.hybridBatteryCostHighRs / 100000).toFixed(1)} lakh
              </strong>
            </p>
            <p>
              Estimated monthly saving: <strong>Rs {analysis.hybridMonthlySavingRs.toLocaleString('en-PK')}</strong>
            </p>
            <p>
              Estimated payback: <strong>{analysis.hybridPaybackYears}</strong>
            </p>
          </div>
        </div>

        <div style={{ marginTop: '0.85rem' }}>
          <button type="button" className="bb-btn bb-btn-primary" onClick={handleSaveQuote}>
            💾 Save Solar Estimate
          </button>
          {savedNotice && <div className="bb-alert bb-alert-green" style={{ marginTop: '0.6rem' }}>{savedNotice}</div>}
        </div>
      </section>

      {/* Worked 5 kW Example & Load-Shifting inside clean drawers */}
      <details className="bb-details-card">
        <summary className="bb-details-summary">
          <span>Worked 5 kW Example &amp; Daytime Load-Shifting Plan</span>
          <span className="bb-source-badge">Self-consumption guide</span>
        </summary>
        <div className="bb-details-body">
          <p style={{ margin: 0 }}>
            <strong>Worked 5 kW example (~675 u/mo, ≥5 kW load, Rs 6.0–9.0 lakh est.):</strong>{' '}
            55% daytime self-use (~371u @ Rs 45 = Rs 16,695/mo avoided) + 45% export (~304u @ Rs 8.13 = Rs 2,472/mo) ≈ Rs 19,167/mo (~3.3 yr midpoint payback).
          </p>
          <div className="bb-qa-grid">
            {SOLAR_LOAD_SHIFT_PLAN.map((item) => (
              <div key={item.appliance} className="bb-qa-border">
                <strong>{item.appliance}</strong> ({item.watts}W) ·{' '}
                <span className="bb-source-badge">{item.recommendedWindow}</span>
                <p style={{ margin: '0.25rem 0 0' }}>{item.why}</p>
              </div>
            ))}
          </div>
        </div>
      </details>

      {/* Vendor-Quote Checker */}
      <section className="bb-card bb-form-stack">
        <h2>Vendor-Quote Checker</h2>
        <p className="bb-info-note">Check per-kW pricing against 2026 market estimates.</p>
        <div className="bb-kpi-grid-3">
          <label className="bb-field">
            <span>Total Quote (Rs)</span>
            <input
              type="number"
              min={50000}
              value={vendorTotalRs}
              onChange={(e) => setVendorTotalRs(e.target.value)}
              className="bb-input"
            />
          </label>
          <label className="bb-field">
            <span>System Size (kW)</span>
            <input
              type="number"
              min={1}
              max={50}
              value={vendorKw}
              onChange={(e) => setVendorKw(e.target.value)}
              className="bb-input"
            />
          </label>
          <label className="bb-field">
            <span>Battery Portion Included (Rs, 0 if grid-tied)</span>
            <input
              type="number"
              min={0}
              value={vendorBatteryRs}
              onChange={(e) => setVendorBatteryRs(e.target.value)}
              className="bb-input"
            />
          </label>
        </div>

        <div
          className={`bb-alert ${
            quoteVerdict.verdict === 'within-range'
              ? 'bb-alert-green'
              : quoteVerdict.verdict === 'above-range'
                ? 'bb-alert-danger'
                : 'bb-alert-amber'
          }`}
        >
          <strong>Solar-only per-kW price: Rs {quoteVerdict.perKwPriceRs.toLocaleString('en-PK')}/kW</strong> —{' '}
          {quoteVerdict.verdictLabel}
          <div style={{ marginTop: '0.25rem' }}>{quoteVerdict.batteryVerdict}</div>
        </div>
      </section>

      <details className="bb-details-card">
        <summary className="bb-details-summary">
          <span>Installer Verification Checklist</span>
          <span className="bb-source-badge">4 checks</span>
        </summary>
        <div className="bb-details-body">
          <ul style={{ margin: 0, paddingInlineStart: '1.1rem' }}>
            <li>Get 2–3 written, itemized quotes (panels, inverter, structure, breakers, earthing).</li>
            <li>Verify Tier-1 panel serial numbers on the manufacturer portal.</li>
            <li>Confirm net-billing timeline and sanctioned load compatibility.</li>
            <li>Verify separate inverter (5–10 yr) and battery cycle warranties.</li>
          </ul>
        </div>
      </details>
    </div>
  );
}
