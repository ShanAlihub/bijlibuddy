import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadStore, saveStore, type MidMonthEntry } from '../lib/store';
import {
  calculateBill,
  cliffWarning,
  unitsLeftToSlab,
  type ConsumerCategory,
} from '../lib/tariff';

export default function GuardianPage() {
  const navigate = useNavigate();
  const [store, setStore] = useState(() => loadStore());

  const latestBill = store.bills[0] ?? store.admin.sampleBills[0];

  const [prevReading, setPrevReading] = useState<string>(
    String(latestBill?.presentReading ?? 14000)
  );
  const [todayReading, setTodayReading] = useState<string>(
    String((latestBill?.presentReading ?? 14000) + 186)
  );
  const [category, setCategory] = useState<ConsumerCategory>(
    latestBill?.category ?? 'protected'
  );
  const [sanctionedLoadKw, setSanctionedLoadKw] = useState<string>(
    String(latestBill?.sanctionedLoadKw ?? 1)
  );
  const [slabAlertEnabled, setSlabAlertEnabled] = useState<boolean>(true);
  const [savedEntry, setSavedEntry] = useState<MidMonthEntry | null>(null);
  const [isScanningPhoto, setIsScanningPhoto] = useState<boolean>(false);
  const [ocrStatus, setOcrStatus] = useState<string>('');
  const [ocrError, setOcrError] = useState<string>('');

  const unitsSoFar = Math.max(
    0,
    Math.round((Number(todayReading) || 0) - (Number(prevReading) || 0))
  );
  const loadKw = Math.max(0.5, Number(sanctionedLoadKw) || 1);

  const slabLeft = useMemo(
    () => unitsLeftToSlab(unitsSoFar, category, store.tariff),
    [unitsSoFar, category, store.tariff]
  );

  const cliff = useMemo(
    () =>
      cliffWarning(
        unitsSoFar,
        category,
        category === 'protected',
        store.tariff,
        loadKw
      ),
    [unitsSoFar, category, store.tariff, loadKw]
  );

  const projectedSoFar = useMemo(
    () =>
      calculateBill(
        {
          units: unitsSoFar,
          category,
          sanctionedLoadKw: loadKw,
          isFiler: true,
          phase: 'single',
        },
        store.tariff
      ),
    [unitsSoFar, category, loadKw, store.tariff]
  );

  const handleSaveCheckIn = (e: FormEvent, viaPhoto = false) => {
    e.preventDefault();
    const current = loadStore();
    const entry: MidMonthEntry = {
      id: `mm-${Date.now()}`,
      billId: latestBill?.id ?? 'manual',
      readingDate: new Date().toISOString().slice(0, 10),
      reading: Number(todayReading) || 0,
      prevReading: Number(prevReading) || 0,
      unitsSoFar,
      unitsLeftToSlab: slabLeft.unitsLeft ?? 0,
      viaPhoto,
    };

    const nextReminders = slabAlertEnabled
      ? [
          {
            id: `rem-slab-${Date.now()}`,
            billId: latestBill?.id ?? 'manual',
            dueDate: latestBill?.dueDate ?? new Date().toISOString().slice(0, 10),
            readingDate: entry.readingDate,
            done: false,
            label: `Slab Alert (${unitsSoFar}u used · ${slabLeft.unitsLeft ?? 0}u left before ${slabLeft.nextSlabAt ?? 'top'} ceiling)`,
          },
          ...current.reminders,
        ]
      : current.reminders;

    const updated = {
      ...current,
      midmonth: [entry, ...current.midmonth],
      reminders: nextReminders,
    };
    saveStore(updated);
    setStore(updated);
    setSavedEntry(entry);
  };

  const handleMeterPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError('');
    setIsScanningPhoto(true);
    setOcrStatus('Loading local OCR scanner…');
    try {
      const { extractBillFromImage } = await import('../lib/ocr');
      const parsed = await extractBillFromImage(file, (_pct, status) => {
        setOcrStatus(status);
      });
      // Route through the same OCR confirm flow if full bill fields read, or fill meter reading directly
      if (parsed.presentReading) {
        setTodayReading(String(parsed.presentReading));
        setOcrStatus(`Meter photo read: ${parsed.presentReading}. Check numbers & save check-in.`);
      } else if (parsed.units) {
        const base = Number(prevReading) || 0;
        setTodayReading(String(base + parsed.units));
        setOcrStatus(`Meter units read: ${parsed.units}. Verify reading below.`);
      } else {
        navigate('/confirm', {
          state: { source: 'upload' as const, ocrFields: parsed },
        });
      }
    } catch (err) {
      setOcrError(
        err instanceof Error
          ? err.message
          : 'Could not read meter photo clearly — please type your reading manually.'
      );
    } finally {
      setIsScanningPhoto(false);
    }
  };

  const pctToCeiling =
    slabLeft.nextSlabAt && slabLeft.nextSlabAt > 0
      ? Math.min(100, Math.round((unitsSoFar / slabLeft.nextSlabAt) * 100))
      : 100;

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>🛡️ Mid-Month Check — Protected Status Guardian</h1>
        <p>
          Check your meter mid-cycle BEFORE crossing 200 (protected), 300, or 400 units.
        </p>
      </div>

      <div className="bb-two-col">
        <form onSubmit={(e) => handleSaveCheckIn(e, false)} className="bb-card bb-form-stack">
          <h2>📟 Enter Today&apos;s Meter Reading</h2>

          <div className="bb-privacy-box">
            <div className="bb-privacy-title">📸 Or snap your physical meter photo</div>
            <label className="bb-btn bb-btn-teal">
              <span aria-hidden="true">📷</span> Snap / Upload Meter Photo (Local OCR)
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleMeterPhoto(e)}
                className="bb-sr-input"
              />
            </label>
            {isScanningPhoto && <small>⏳ {ocrStatus}</small>}
            {!isScanningPhoto && ocrStatus && <small>✅ {ocrStatus}</small>}
            {ocrError && <div className="bb-alert bb-alert-danger">{ocrError}</div>}
          </div>

          <label className="bb-field">
            <span>Last Bill Closing Reading</span>
            <input
              type="number"
              min={0}
              value={prevReading}
              onChange={(e) => setPrevReading(e.target.value)}
              className="bb-input"
            />
          </label>

          <label className="bb-field">
            <span>Today&apos;s Meter Reading</span>
            <input
              type="number"
              min={0}
              value={todayReading}
              onChange={(e) => setTodayReading(e.target.value)}
              className="bb-input"
            />
          </label>

          <div className="bb-form-grid">
            <label className="bb-field">
              <span>Current Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ConsumerCategory)}
                className="bb-input"
              >
                <option value="protected">Protected (≤200 for 6 months)</option>
                <option value="unprotected">Unprotected</option>
                <option value="lifeline">Lifeline (≤100)</option>
              </select>
            </label>

            <label className="bb-field">
              <span>Sanctioned Load (kW)</span>
              <input
                type="number"
                min={0.5}
                max={20}
                step={0.5}
                value={sanctionedLoadKw}
                onChange={(e) => setSanctionedLoadKw(e.target.value)}
                className="bb-input"
              />
            </label>
          </div>

          <label className="bb-checkbox-row">
            <input
              type="checkbox"
              checked={slabAlertEnabled}
              onChange={(e) => setSlabAlertEnabled(e.target.checked)}
            />
            <span>Save slab alert reminder to my Reminders list</span>
          </label>

          <button type="submit" className="bb-btn bb-btn-primary">
            ✅ Save Mid-Month Check-In
          </button>

          {savedEntry && (
            <div className="bb-alert bb-alert-green">
              Check-in saved ({savedEntry.unitsSoFar} units so far ·{' '}
              {savedEntry.unitsLeftToSlab} units left to slab limit).
            </div>
          )}
        </form>

        <section className="bb-card bb-form-stack">
          <h2>🎯 Live Slab &amp; Cliff Guard</h2>
          <div className="bb-guardian-kpis">
            <div className="bb-kpi-box">
              <span>Units used so far</span>
              <strong>{unitsSoFar} units</strong>
            </div>
            <div className="bb-kpi-box">
              <span>
                {category === 'protected'
                  ? 'Units left to stay protected'
                  : 'Units left to next slab'}
              </span>
              <strong className="bb-slab-num">
                {slabLeft.unitsLeft !== null ? `${slabLeft.unitsLeft} units` : 'Top slab'}
              </strong>
            </div>
            <div className="bb-kpi-box">
              <span>Estimated bill so far</span>
              <strong>Rs {projectedSoFar.total.toLocaleString('en-PK')}</strong>
            </div>
          </div>

          <div className="bb-slab-meter-track">
            <div className="bb-slab-meter-fill" style={{ width: `${pctToCeiling}%` }} />
          </div>
          <small>
            {slabLeft.unitsLeft !== null
              ? `${slabLeft.unitsLeft} units left to stay at or below ${slabLeft.nextSlabAt} units (next rate: Rs ${slabLeft.nextSlabRate}/unit).`
              : `Currently in ${slabLeft.currentSlabLabel}.`}
          </small>

          {cliff ? (
            <div className={`bb-cliff-box is-${cliff.level}`}>
              <strong>⚠️ {cliff.thresholdUnits}-Unit Cliff Warning:</strong> {cliff.message}
              <div style={{ marginTop: '0.35rem' }}>
                Bill at {cliff.thresholdUnits}u: Rs{' '}
                {cliff.projectedBillAtCurrent.toLocaleString('en-PK')} → Next unit: Rs{' '}
                {cliff.projectedBillAtNextUnit.toLocaleString('en-PK')} (
                <strong>+Rs {cliff.jumpRs.toLocaleString('en-PK')}</strong>)
              </div>
            </div>
          ) : (
            <div className="bb-alert bb-alert-teal">
              ✅ You are currently clear of immediate 200/300/400 slab cliffs. Keep watching weekly!
            </div>
          )}

          {latestBill && (
            <Link to={`/plan/${latestBill.id}`} className="bb-btn bb-btn-amber">
              📉 Open Savings Plan to Stay Under Target
            </Link>
          )}
        </section>
      </div>

      {store.midmonth.length > 0 && (
        <section className="bb-card">
          <h2>🕒 Recent Mid-Month Check-Ins</h2>
          <div className="bb-qa-grid">
            {store.midmonth.slice(0, 6).map((mm) => (
              <div key={mm.id} className="bb-qa-border">
                <strong>{mm.readingDate}</strong> — Reading {mm.reading} ({mm.unitsSoFar} units used)
                <div>
                  <small>Units left to slab: {mm.unitsLeftToSlab}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
