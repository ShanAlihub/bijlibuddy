import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../lib/LanguageContext';
import type { OcrParsedFields } from '../lib/ocr';
import {
  DISCO_LIST,
  loadStore,
  saveStore,
  type BillRecord,
  type BillSource,
  type DiscoName,
} from '../lib/store';
import { calculateBill, type ConsumerCategory, type MeterPhase } from '../lib/tariff';

interface ConfirmLocationState {
  source?: BillSource;
  disco?: DiscoName;
  ocrFields?: OcrParsedFields;
  referenceNumber?: string;
  quickManual?: {
    units: number;
    printedTotal?: number;
    referenceNumber?: string;
    sanctionedLoadKw: number;
  };
}

export default function ConfirmPage() {
  const { pack } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const store = loadStore();

  const state = (location.state as ConfirmLocationState | null) ?? {};
  const sampleId = searchParams.get('sample');
  const sampleBill = sampleId
    ? store.admin.sampleBills.find((b) => b.id === sampleId)
    : undefined;

  const ocr = state.ocrFields;
  const quick = state.quickManual;
  const isOcrMode = Boolean(ocr);

  const initialSource: BillSource = sampleBill
    ? 'sample'
    : state.source ?? (isOcrMode ? 'upload' : 'manual');

  const ocrSnapshot = {
    units: ocr?.units !== undefined ? String(ocr.units) : '',
    prevReading: ocr?.prevReading !== undefined ? String(ocr.prevReading) : '',
    presentReading: ocr?.presentReading !== undefined ? String(ocr.presentReading) : '',
    referenceNumber: ocr?.referenceNumber ?? '',
    sanctionedLoadKw:
      ocr?.sanctionedLoadKw !== undefined ? String(ocr.sanctionedLoadKw) : '',
    dueDate: ocr?.dueDate ?? '',
    readingDays: ocr?.readingDays !== undefined ? String(ocr.readingDays) : '',
    arrears: ocr?.arrears !== undefined ? String(ocr.arrears) : '',
  };

  const [disco, setDisco] = useState<string>(
    sampleBill?.disco ?? state.disco ?? 'LESCO'
  );
  const [units, setUnits] = useState<string>(
    sampleBill
      ? String(sampleBill.units)
      : quick
        ? String(quick.units)
        : ocrSnapshot.units || '220'
  );
  const [printedTotal, setPrintedTotal] = useState<string>(
    sampleBill?.printedTotal
      ? String(sampleBill.printedTotal)
      : quick?.printedTotal
        ? String(quick.printedTotal)
        : ''
  );
  const [prevReading, setPrevReading] = useState<string>(
    sampleBill ? String(sampleBill.prevReading) : ocrSnapshot.prevReading || '14000'
  );
  const [presentReading, setPresentReading] = useState<string>(
    sampleBill
      ? String(sampleBill.presentReading)
      : quick
        ? String(14000 + quick.units)
        : ocrSnapshot.presentReading || '14220'
  );
  const [referenceNumber, setReferenceNumber] = useState<string>(
    sampleBill?.referenceNumber ??
      quick?.referenceNumber ??
      state.referenceNumber ??
      ocrSnapshot.referenceNumber ??
      ''
  );
  const [category, setCategory] = useState<ConsumerCategory>(
    sampleBill?.category ?? 'unprotected'
  );
  const [sanctionedLoadKw, setSanctionedLoadKw] = useState<string>(
    sampleBill
      ? String(sampleBill.sanctionedLoadKw)
      : quick
        ? String(quick.sanctionedLoadKw)
        : ocrSnapshot.sanctionedLoadKw || '1'
  );
  const [peakUnits, setPeakUnits] = useState<string>('');
  const [offPeakUnits, setOffPeakUnits] = useState<string>('');
  const [mdiKw, setMdiKw] = useState<string>('');

  const [billMonth, setBillMonth] = useState<string>(
    sampleBill?.month ?? new Date().toISOString().slice(0, 7)
  );
  // Explicit non-filer default (unless sample bill sets ATL filer explicitly)
  const [isFiler, setIsFiler] = useState<boolean>(sampleBill?.isFiler ?? false);
  const [phase, setPhase] = useState<MeterPhase>(sampleBill?.phase ?? 'single');
  const [tou, setTou] = useState<boolean>(sampleBill?.tou ?? ocr?.tou ?? false);
  const [dueDate, setDueDate] = useState<string>(
    sampleBill?.dueDate ?? (ocrSnapshot.dueDate || '2026-12-15')
  );
  const [readingDays, setReadingDays] = useState<string>(
    sampleBill?.readingDays ? String(sampleBill.readingDays) : ocrSnapshot.readingDays || '30'
  );
  const [isEstimatedReading, setIsEstimatedReading] = useState<boolean>(
    sampleBill?.isEstimatedReading ?? ocr?.isEstimatedReading ?? false
  );
  const [arrears, setArrears] = useState<string>(
    sampleBill?.arrears ? String(sampleBill.arrears) : ocrSnapshot.arrears || '0'
  );
  const [reportedOcr, setReportedOcr] = useState<boolean>(false);

  const numericLoadPreview = Number(sanctionedLoadKw) || 1;
  const isHighLoadTou = numericLoadPreview >= 5;

  const handleReadingChange = (nextPrev: string, nextPres: string) => {
    setPrevReading(nextPrev);
    setPresentReading(nextPres);
    const p1 = Number(nextPrev);
    const p2 = Number(nextPres);
    if (Number.isFinite(p1) && Number.isFinite(p2) && p2 >= p1 && p2 > 0) {
      setUnits(String(Math.round(p2 - p1)));
    }
  };

  const renderFieldDiff = (
    fieldKey: NonNullable<keyof NonNullable<OcrParsedFields['fieldConfidence']>>,
    ocrVal: string,
    currentVal: string
  ) => {
    if (!isOcrMode) {
      return <span className="bb-diff-pill is-manual">{pack.confirm.manualBadge}</span>;
    }
    const conf = ocr?.fieldConfidence?.[fieldKey];
    return (
      <div className="bb-diff-row">
        <span className="bb-diff-pill is-ocr">
          {pack.confirm.ocrBadge}: <strong>{ocrVal || '—'}</strong>
          {conf !== undefined ? ` (${conf}% conf)` : ''}
        </span>
        <span className="bb-diff-pill is-user">
          {pack.confirm.userBadge}: <strong>{currentVal || '—'}</strong>
        </span>
      </div>
    );
  };

  const handleReportOcrMisread = () => {
    const current = loadStore();
    saveStore({
      ...current,
      admin: {
        ...current.admin,
        feedback: [
          {
            id: `fb-${Date.now()}`,
            field: 'units / readings',
            ocrValue: `units=${ocrSnapshot.units || 'empty'}, ref=${ocrSnapshot.referenceNumber || 'empty'}`,
            correctedValue: `units=${units}, ref=${referenceNumber}`,
            note: 'User reported OCR correction on Confirm screen',
            fixed: false,
            createdAt: new Date().toISOString(),
          },
          ...current.admin.feedback,
        ],
      },
    });
    setReportedOcr(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericUnits = Math.max(0, Math.round(Number(units) || 0));
    const numericLoad = Math.max(0.5, Number(sanctionedLoadKw) || 1);
    const numericArrears = Math.max(0, Math.round(Number(arrears) || 0));
    const numericDays = Math.max(1, Math.round(Number(readingDays) || 30));
    const numericPrinted = printedTotal ? Math.max(0, Math.round(Number(printedTotal))) : undefined;

    const hasTouSplit =
      numericLoad >= 5 && (peakUnits.trim() !== '' || offPeakUnits.trim() !== '');
    const parsedPeak = hasTouSplit ? Math.max(0, Math.round(Number(peakUnits) || 0)) : undefined;
    const parsedOffPeak = hasTouSplit ? Math.max(0, Math.round(Number(offPeakUnits) || 0)) : undefined;
    const parsedMdi =
      numericLoad >= 5 && mdiKw.trim() !== ''
        ? Math.max(0, Number(mdiKw) || 0)
        : undefined;

    const effectiveCat: ConsumerCategory = numericLoad >= 5 ? 'unprotected' : category;

    const charges = calculateBill(
      {
        units: numericUnits,
        category: effectiveCat,
        sanctionedLoadKw: numericLoad,
        isFiler,
        phase,
        tou: numericLoad >= 5 ? true : tou,
        peakUnits: parsedPeak,
        offPeakUnits: parsedOffPeak,
        mdiKw: parsedMdi,
        disco,
        billMonth,
      },
      store.tariff
    );

    const id = `bill-${Date.now()}`;
    const newBill: BillRecord = {
      id,
      label: `${charges.units} units (${charges.effectiveCategory}${charges.isTouBilled ? ' ToU' : ''})`,
      month: billMonth,
      disco,
      referenceNumber: referenceNumber.replace(/\D/g, '') || undefined,
      units: charges.units,
      prevReading: Math.max(0, Math.round(Number(prevReading) || 0)),
      presentReading: Math.max(0, Math.round(Number(presentReading) || 0)),
      category: effectiveCat,
      sanctionedLoadKw: numericLoad,
      isFiler,
      phase,
      tou: charges.tou,
      peakUnits: charges.peakUnits,
      offPeakUnits: charges.offPeakUnits,
      mdiKw: parsedMdi,
      printedTotal: numericPrinted,
      isEstimatedReading,
      readingDays: numericDays,
      arrears: numericArrears,
      history6Months: [...store.users.history6Months.slice(-5), charges.units],
      charges,
      total: charges.total,
      dueDate,
      source: initialSource,
      ocrConfirmed: true,
      createdAt: new Date().toISOString(),
    };

    const current = loadStore();
    const monthKey = newBill.month;
    saveStore({
      ...current,
      bills: [newBill, ...current.bills],
      users: {
        ...current.users,
        history6Months: newBill.history6Months ?? current.users.history6Months,
      },
      admin: {
        ...current.admin,
        analytics: {
          ...current.admin.analytics,
          billsChecked: current.admin.analytics.billsChecked + 1,
          monthlyUsage: {
            ...current.admin.analytics.monthlyUsage,
            [monthKey]: (current.admin.analytics.monthlyUsage[monthKey] ?? 0) + 1,
          },
        },
      },
    });

    navigate(`/result/${id}`);
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>{pack.confirm.title}</h1>
        <p>{pack.confirm.subtitle}</p>
        {isOcrMode && (
          <div className="bb-alert bb-alert-teal">
            🤖 OCR read — please confirm (overall confidence: {ocr?.confidence ?? 0}%).{' '}
            {ocr?.pdfNote ? `${ocr.pdfNote} ` : ''}Edit any field below before running the crew.
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="bb-card bb-confirm-form">
        <div className="bb-form-grid">
          <label className="bb-field">
            <span>DISCO</span>
            <select
              value={disco}
              onChange={(e) => setDisco(e.target.value)}
              className="bb-input"
            >
              {DISCO_LIST.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label className="bb-field">
            <span>Printed Bill Total (Rs, optional — checks mismatch)</span>
            <input
              type="number"
              min={0}
              value={printedTotal}
              onChange={(e) => setPrintedTotal(e.target.value)}
              placeholder="Optional printed bill total"
              className="bb-input"
            />
          </label>

          <label className="bb-field">
            <span>{pack.confirm.units}</span>
            <input
              type="number"
              min={0}
              required
              value={units}
              onChange={(e) => setUnits(e.target.value)}
              className="bb-input"
            />
            {renderFieldDiff('units', ocrSnapshot.units, units)}
          </label>

          <label className="bb-field">
            <span>{pack.confirm.referenceNumber}</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={17}
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="14112345678901"
              className="bb-input"
            />
            {renderFieldDiff('referenceNumber', ocrSnapshot.referenceNumber, referenceNumber)}
          </label>

          <label className="bb-field">
            <span>{pack.confirm.prevReading}</span>
            <input
              type="number"
              min={0}
              value={prevReading}
              onChange={(e) => handleReadingChange(e.target.value, presentReading)}
              className="bb-input"
            />
            {renderFieldDiff('prevReading', ocrSnapshot.prevReading, prevReading)}
          </label>

          <label className="bb-field">
            <span>{pack.confirm.presentReading}</span>
            <input
              type="number"
              min={0}
              value={presentReading}
              onChange={(e) => handleReadingChange(prevReading, e.target.value)}
              className="bb-input"
            />
            {renderFieldDiff('presentReading', ocrSnapshot.presentReading, presentReading)}
          </label>

          <label className="bb-field">
            <span>{pack.confirm.category}</span>
            <select
              value={isHighLoadTou ? 'unprotected' : category}
              disabled={isHighLoadTou}
              onChange={(e) => setCategory(e.target.value as ConsumerCategory)}
              className="bb-input"
            >
              <option value="protected">{pack.confirm.protectedOpt}</option>
              <option value="unprotected">{pack.confirm.unprotectedOpt}</option>
              <option value="lifeline">{pack.confirm.lifelineOpt}</option>
            </select>
            {isHighLoadTou && (
              <small>Protected &amp; Lifeline are not available at ≥5 kW (ToU applies).</small>
            )}
          </label>

          <label className="bb-field">
            <span>{pack.confirm.sanctionedLoad}</span>
            <input
              type="number"
              min={0.5}
              max={50}
              step={0.5}
              value={sanctionedLoadKw}
              onChange={(e) => setSanctionedLoadKw(e.target.value)}
              className="bb-input"
            />
            {renderFieldDiff('sanctionedLoadKw', ocrSnapshot.sanctionedLoadKw, sanctionedLoadKw)}
          </label>

          <div className="bb-field">
            <span>{pack.confirm.filerStatus} (Required Explicit Choice)</span>
            <div className="bb-radio-stack">
              <label className="bb-checkbox-row">
                <input
                  type="radio"
                  name="filerStatus"
                  checked={!isFiler}
                  onChange={() => setIsFiler(false)}
                />
                <span>Non-filer (tax applies if bill ≥ Rs 25,000) — change if you are on the ATL</span>
              </label>
              <label className="bb-checkbox-row">
                <input
                  type="radio"
                  name="filerStatus"
                  checked={isFiler}
                  onChange={() => setIsFiler(true)}
                />
                <span>Filer (on ATL — no 7.5% Income Tax)</span>
              </label>
            </div>
          </div>

          <label className="bb-field">
            <span>Billing Month (YYYY-MM)</span>
            <input
              type="month"
              value={billMonth}
              onChange={(e) => setBillMonth(e.target.value)}
              className="bb-input"
            />
          </label>

          <label className="bb-field">
            <span>{pack.confirm.phaseLabel}</span>
            <select
              value={phase}
              onChange={(e) => setPhase(e.target.value as MeterPhase)}
              className="bb-input"
            >
              <option value="single">{pack.confirm.singlePhase}</option>
              <option value="three">{pack.confirm.threePhase}</option>
            </select>
          </label>

          <label className="bb-field">
            <span>{pack.confirm.dueDate}</span>
            <input
              type="text"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="bb-input"
            />
            {renderFieldDiff('dueDate', ocrSnapshot.dueDate, dueDate)}
          </label>

          <label className="bb-field">
            <span>{pack.confirm.readingDays}</span>
            <input
              type="number"
              min={1}
              max={90}
              value={readingDays}
              onChange={(e) => setReadingDays(e.target.value)}
              className="bb-input"
            />
            {renderFieldDiff('readingDays', ocrSnapshot.readingDays, readingDays)}
          </label>

          <label className="bb-field">
            <span>{pack.confirm.arrears}</span>
            <input
              type="number"
              min={0}
              value={arrears}
              onChange={(e) => setArrears(e.target.value)}
              className="bb-input"
            />
            {renderFieldDiff('arrears', ocrSnapshot.arrears, arrears)}
          </label>
        </div>

        {category === 'lifeline' && !isHighLoadTou && (
          <div className="bb-alert bb-alert-teal">
            ℹ️ <strong>Lifeline:</strong> single-phase, up to 1 kW, 100 units or less in every month of the past year, not a ToU meter — no FCA/QTA/fixed charge.
          </div>
        )}

        {isHighLoadTou && (
          <div className="bb-alert bb-alert-amber bb-form-stack" style={{ marginTop: '0.85rem' }}>
            <strong>⏱️ Time-of-Use (ToU) Meter Active (Sanctioned Load ≥ 5 kW)</strong>
            <small>
              Enter peak &amp; off-peak units + MDI (kW) below if shown on your bill. Leave blank for a clearly labelled blended estimate.
            </small>
            <div className="bb-kpi-grid-3">
              <label className="bb-field">
                <span>Peak Units (Rs {store.tariff.touRates.peak}/u)</span>
                <input
                  type="number"
                  min={0}
                  value={peakUnits}
                  onChange={(e) => setPeakUnits(e.target.value)}
                  placeholder="Optional"
                  className="bb-input"
                />
              </label>
              <label className="bb-field">
                <span>Off-Peak Units (Rs {store.tariff.touRates.offPeak}/u)</span>
                <input
                  type="number"
                  min={0}
                  value={offPeakUnits}
                  onChange={(e) => setOffPeakUnits(e.target.value)}
                  placeholder="Optional"
                  className="bb-input"
                />
              </label>
              <label className="bb-field">
                <span>Actual MDI (kW)</span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={mdiKw}
                  onChange={(e) => setMdiKw(e.target.value)}
                  placeholder={`Default 50% = ${(numericLoadPreview * 0.5).toFixed(1)} kW`}
                  className="bb-input"
                />
              </label>
            </div>
          </div>
        )}

        <div className="bb-toggle-list">
          <label className="bb-checkbox-row">
            <input
              type="checkbox"
              checked={isEstimatedReading}
              onChange={(e) => setIsEstimatedReading(e.target.checked)}
            />
            <span>{pack.confirm.estimatedFlag}</span>
          </label>

          <label className="bb-checkbox-row">
            <input
              type="checkbox"
              checked={isHighLoadTou || tou}
              disabled={isHighLoadTou}
              onChange={(e) => setTou(e.target.checked)}
            />
            <span>{pack.confirm.touLabel}</span>
          </label>
        </div>

        <div className="bb-confirm-actions">
          <button type="submit" className="bb-btn bb-btn-primary">
            <span aria-hidden="true">⚡</span> {pack.confirm.submitBtn}
          </button>

          {isOcrMode && (
            <button
              type="button"
              className="bb-btn bb-btn-outline"
              onClick={handleReportOcrMisread}
              disabled={reportedOcr}
            >
              <span aria-hidden="true">🚩</span>{' '}
              {reportedOcr ? pack.confirm.ocrReported : pack.confirm.ocrReportBtn}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
