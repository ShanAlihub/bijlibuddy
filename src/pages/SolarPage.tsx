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
        <h1>☀️ Solar Sizer — 2026 Net Billing (S.R.O. 251(I)/2026)</h1>
        <p>
          Sized on YOUR monthly units for self-consumption + hybrid batteries — export credit is Rs 8.13/unit (NEPRA reference figure 2026, S.R.O. 1501(I)/2026; press quoted Rs 10–11; the rate follows the power purchase price and can change) while grid imports cost Rs 37–55/unit.
        </p>
      </div>

      <div className="bb-alert bb-alert-amber">
        ⚠️ <strong>All solar costs &amp; paybacks are ESTIMATES</strong> (1 kW ≈ 120–150 units/month; 5 kW on-grid ≈ Rs 6–9 lakh). Always get 2–3 written installer quotes.
      </div>

      <div className="bb-alert bb-alert-teal">
        📜 <strong>2026 Prosumer Rules (S.R.O. 251(I)/2026):</strong> New contracts are <strong>5 years</strong> (was 7); system size <strong>cannot exceed your sanctioned load</strong>; agreements signed <strong>before 9 Feb 2026</strong> keep old net-metering terms until expiry.
      </div>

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

      {/* Worked 5 kW Example (S.R.O. 251(I)/2026) */}
      <section className="bb-card">
        <h2>📐 Worked 5 kW Solar Example (S.R.O. 251(I)/2026 · Estimate)</h2>
        <p>
          For a typical 5 kW home (~600–750 units/month generation, ~675 midpoint; requires ≥5 kW sanctioned load):
        </p>
        <ul>
          <li><strong>Estimated On-Grid Cost:</strong> Rs 6.0–9.0 lakh (estimate; get 2–3 written quotes).</li>
          <li><strong>Self-Consumption Value (55% daytime = ~371 u @ ~Rs 45/u avoided import):</strong> ~Rs 16,695/month saved.</li>
          <li><strong>Export Credit (45% exported = ~304 u @ Rs 8.13/u, S.R.O. 1501(I)/2026):</strong> ~Rs 2,472/month credit.</li>
          <li><strong>Combined Estimated Saving &amp; Payback:</strong> ~Rs 19,167/month → ~3.3 years midpoint payback (3–4 yrs typical estimate).</li>
        </ul>
      </section>

      {/* Load-Shifting Planner */}
      <section className="bb-card">
        <h2>🕒 Daytime Load-Shifting Planner (Self-Consumption First)</h2>
        <div className="bb-qa-grid">
          {SOLAR_LOAD_SHIFT_PLAN.map((item) => (
            <div key={item.appliance} className="bb-qa-border">
              <strong>{item.appliance}</strong> ({item.watts}W)
              <div>
                <span className="bb-source-badge">{item.recommendedWindow}</span>
              </div>
              <p style={{ marginBottom: 0 }}>{item.why}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Vendor-Quote Checker */}
      <section className="bb-card bb-form-stack">
        <h2>🧾 Vendor-Quote Checker</h2>
        <p>Paste a vendor quote to check per-kW pricing against typical 2026 market estimates.</p>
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

      <section className="bb-card">
        <h2>✅ Installer Verification Checklist</h2>
        <ul>
          <li>Get 2–3 written, itemized quotes (panels, inverter, structure, DC/AC breakers, earthing).</li>
          <li>Verify Tier-1 panel serial numbers on the manufacturer portal before installation.</li>
          <li>Confirm green-meter / net-billing timeline and existing LESCO sanctioned load compatibility.</li>
          <li>Ask for separate inverter warranty (typically 5–10 years) and battery cycle warranty.</li>
        </ul>
      </section>
    </div>
  );
}
