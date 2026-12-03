import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLanguage } from '../lib/LanguageContext';
import { runAgentCrewParallel, type CrewRunResult } from '../lib/agents';
import {
  generateComplaintPdf,
  logComplaintToStore,
  routeComplaintFromReference,
} from '../lib/complaints';
import { fetchExplainNarration, type ExplainTraceResult } from '../lib/explainClient';
import { downloadReminderIcs } from '../lib/ics';
import { decodeBillShareToken, encodeBillShareToken } from '../lib/share';
import { loadStore, type BillRecord, type ComplaintRecord } from '../lib/store';
import {
  calculateBill,
  cliffWarning,
  latePaymentSurcharge,
  unitsLeftToSlab,
} from '../lib/tariff';

const BAR_COLORS: Record<string, string> = {
  energy: '#0f5132',
  fca: '#f59e0b',
  qta: '#0d9488',
  debtSurcharge: '#e11d48',
  fixedCharge: '#2563eb',
  gst: '#7c3aed',
  incomeTax: '#9333ea',
};

function computeDaysPastDue(dueDateStr: string): number {
  const dueMs = Date.parse(dueDateStr);
  if (!Number.isFinite(dueMs)) return 0;
  const diffDays = Math.floor((Date.now() - dueMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export default function ResultPage() {
  const { id, encoded } = useParams<{ id?: string; encoded?: string }>();
  const { lang, pack } = useLanguage();
  const store = loadStore();

  const rawBill: BillRecord = useMemo(() => {
    if (encoded) {
      const decoded = decodeBillShareToken(encoded, store.tariff);
      if (decoded) return decoded;
    }
    return (
      store.bills.find((b) => b.id === id) ??
      store.admin.sampleBills.find((b) => b.id === id) ??
      store.admin.sampleBills[0]
    );
  }, [encoded, id, store.bills, store.admin.sampleBills, store.tariff]);

  // Always compute charges deterministically from the live tariff table
  const bill: BillRecord = useMemo(() => {
    const charges = calculateBill(
      {
        units: rawBill.units,
        category: rawBill.category,
        sanctionedLoadKw: rawBill.sanctionedLoadKw,
        isFiler: rawBill.isFiler,
        phase: rawBill.phase,
        tou: rawBill.tou,
        peakUnits: rawBill.peakUnits,
        offPeakUnits: rawBill.offPeakUnits,
        mdiKw: rawBill.mdiKw,
        disco: rawBill.disco,
        billMonth: rawBill.month,
        history6Months: rawBill.history6Months,
      },
      store.tariff
    );
    return { ...rawBill, charges, total: charges.total };
  }, [rawBill, store.tariff]);

  const prevBill = useMemo(() => {
    return store.bills.find((b) => b.id !== bill.id) ?? null;
  }, [store.bills, bill.id]);

  const [crew, setCrew] = useState<CrewRunResult | null>(null);
  const [crewStepDone, setCrewStepDone] = useState<boolean>(false);
  const [explainTrace, setExplainTrace] = useState<ExplainTraceResult | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [traceOpen, setTraceOpen] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [voiceFallbackText, setVoiceFallbackText] = useState<string>('');
  const [loggedComplaint, setLoggedComplaint] = useState<ComplaintRecord | null>(null);
  const [shareCopied, setShareCopied] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setCrewStepDone(false);
    void runAgentCrewParallel(bill, prevBill, store.tariff, lang).then(async (res) => {
      if (!active) return;
      setCrew(res);
      setCrewStepDone(true);

      const templateText = `${res.explainer.summary} ${res.detective.headline}`;
      const trace = await fetchExplainNarration(bill, res.detective, lang, templateText);
      if (active) setExplainTrace(trace);
    });
    return () => {
      active = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [bill, prevBill, store.tariff, lang]);

  const slabLeft = useMemo(
    () =>
      unitsLeftToSlab(
        bill.units,
        bill.charges.effectiveCategory,
        store.tariff,
        bill.sanctionedLoadKw
      ),
    [bill.units, bill.charges.effectiveCategory, store.tariff, bill.sanctionedLoadKw]
  );

  const cliff = useMemo(
    () =>
      cliffWarning(
        bill.units,
        bill.category,
        bill.category === 'protected',
        store.tariff,
        bill.sanctionedLoadKw
      ),
    [bill.units, bill.category, store.tariff, bill.sanctionedLoadKw]
  );

  const routing = useMemo(
    () => routeComplaintFromReference(bill.referenceNumber, bill.disco),
    [bill.referenceNumber, bill.disco]
  );

  const daysLate = useMemo(() => computeDaysPastDue(bill.dueDate), [bill.dueDate]);
  const lps = useMemo(
    () => latePaymentSurcharge(bill.charges, daysLate),
    [bill.charges, daysLate]
  );
  const lpsWithin3 = useMemo(() => latePaymentSurcharge(bill.charges, 2), [bill.charges]);
  const lpsAfter3 = useMemo(() => latePaymentSurcharge(bill.charges, 5), [bill.charges]);

  const monthDelta = useMemo(() => {
    if (!prevBill) return null;
    const unitsDiff = bill.units - prevBill.units;
    const fcaDiff = Math.round((bill.charges.fca - prevBill.charges.fca) * 100) / 100;
    const totalDiff = bill.total - prevBill.total;
    const causes: string[] = [];
    if (unitsDiff !== 0) {
      causes.push(`units ${unitsDiff > 0 ? 'up' : 'down'} ${Math.abs(unitsDiff)}`);
    }
    if (Math.abs(fcaDiff) >= 1) {
      causes.push(`FCA ${fcaDiff > 0 ? 'up' : 'down'} Rs ${Math.abs(Math.round(fcaDiff))}`);
    }
    if (bill.charges.slabRatePerUnit !== prevBill.charges.slabRatePerUnit) {
      causes.push(
        `slab rate Rs ${prevBill.charges.slabRatePerUnit} → Rs ${bill.charges.slabRatePerUnit}`
      );
    }
    return {
      prevLabel: prevBill.month,
      unitsDiff,
      fcaDiff,
      totalDiff,
      summary: causes.join(' · ') || 'Identical usage & rates',
    };
  }, [bill, prevBill]);

  const shareUrl = useMemo(() => {
    const token = encodeBillShareToken(bill);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/#/r/${token}`;
  }, [bill]);

  const moneyBars = useMemo(() => {
    const items = [
      { key: 'energy', label: 'Energy (Bijli)', amount: bill.charges.energy },
      { key: 'fca', label: 'FCA', amount: bill.charges.fca },
      { key: 'qta', label: 'QTA', amount: bill.charges.qta },
      {
        key: 'debtSurcharge',
        label: bill.disco === 'K-Electric' ? 'PHL (Debt)' : 'Debt Surcharge (FC)',
        amount: bill.charges.debtSurcharge,
      },
      { key: 'fixedCharge', label: 'Fixed Charge', amount: bill.charges.fixedCharge },
      { key: 'gst', label: 'GST (18%)', amount: bill.charges.gst },
      ...(bill.charges.duty > 0
        ? [{ key: 'duty', label: 'Electricity Duty', amount: bill.charges.duty }]
        : []),
      ...(bill.charges.incomeTax > 0
        ? [{ key: 'incomeTax', label: 'Income Tax (7.5%)', amount: bill.charges.incomeTax }]
        : []),
    ];
    const maxVal = Math.max(1, ...items.map((i) => i.amount));
    return items.map((item) => ({
      ...item,
      pct: Math.round((item.amount / maxVal) * 100),
    }));
  }, [bill.charges, bill.disco]);

  const buildShareText = () => {
    const verdict = crew?.detective.headline ?? '';
    const plan = crew?.planner.summary ?? '';
    const refCode = store.users.referralCode || 'BB-PK-200';
    return [
      `⚡ BijliBuddy Bill Check (${bill.disco} · ${bill.units} units · ${bill.charges.effectiveCategory})`,
      `Total Hisab: Rs ${bill.total.toLocaleString('en-PK')} (+ Arrears: Rs ${(bill.arrears ?? 0).toLocaleString('en-PK')})`,
      `Verdict: ${verdict}`,
      `Plan: ${plan}`,
      `Open this bill: ${shareUrl}`,
      `Invite code (unlock Pro): ${refCode}`,
      `Estimate — your DISCO bill is the final figure.`,
    ].join('\n');
  };

  const handleVoiceReadout = () => {
    const speechText = `${crew?.detective.headline ?? ''} ${crew?.planner.summary ?? ''}`.trim();
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      setVoiceFallbackText(`${pack.result.voiceUnavailable}\n\n${speechText}`);
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    // Note: Google TTS uses ur-IN for Urdu (there is no ur-PK locale)
    const urduVoice = voices.find(
      (v) => v.lang.toLowerCase().startsWith('ur-in') || v.lang.toLowerCase().startsWith('ur')
    );
    const fallbackVoice = voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    if (!urduVoice && (lang === 'ur' || lang === 'pa')) {
      setVoiceFallbackText(`${pack.result.voiceUnavailable}\n\n${speechText}`);
      if (!fallbackVoice) return;
    } else {
      setVoiceFallbackText('');
    }

    const utterance = new SpeechSynthesisUtterance(speechText);
    if (urduVoice && (lang === 'ur' || lang === 'pa')) {
      utterance.voice = urduVoice;
      utterance.lang = urduVoice.lang;
    } else if (fallbackVoice) {
      utterance.voice = fallbackVoice;
      utterance.lang = fallbackVoice.lang;
    }
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => {
      setIsSpeaking(false);
      setVoiceFallbackText(`${pack.result.voiceUnavailable}\n\n${speechText}`);
    };

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleComplaint = async () => {
    if (!crew) return;
    await generateComplaintPdf(bill, crew.detective, routing);
    const cmp = logComplaintToStore(bill, routing);
    setLoggedComplaint(cmp);
  };

  const handleCopyShare = async () => {
    const text = buildShareText();
    try {
      await navigator.clipboard.writeText(text);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    }
  };

  const slabMeterPct =
    slabLeft.nextSlabAt && slabLeft.unitsLeft !== null
      ? Math.min(100, Math.round((bill.units / slabLeft.nextSlabAt) * 100))
      : 100;

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-tariff-asof">
        <span>
          📌 <strong>Tariff as of {store.tariff.updatedAt}</strong> ({store.tariff.sourceLabel}, v
          {store.tariff.version}) — FCA Rs {store.tariff.fca.ratePerUnit.toFixed(4)} (
          {store.tariff.fca.sroRef}), QTA Rs {store.tariff.qta.ratePerUnit.toFixed(4)} (
          {store.tariff.qta.label}). December values proposed (flat FCA Rs 3.04 + QTA Rs 1.34,
          NEPRA hearing Dec 2) — not yet notified; an admin can update them in Local settings when
          notified.
        </span>
      </div>

      {bill.charges.adjustmentWarnings.length > 0 && (
        <div className="bb-alert bb-alert-amber" role="status">
          ⏳ <strong>Adjustment Validity Notice ({bill.charges.billMonth}):</strong>{' '}
          {bill.charges.adjustmentWarnings.join(' · ')}
        </div>
      )}

      {bill.charges.eligibilityNote && (
        <div className="bb-alert bb-alert-amber" role="status">
          ⚖️ <strong>Eligibility Gate Applied:</strong> {bill.charges.eligibilityNote}
        </div>
      )}

      <div className="bb-disclaimer-bar">
        <span>ℹ️ {pack.result.estimateDisclaimer}</span>
        <span>⚖️ {pack.result.adviceDisclaimer}</span>
        <span className="bb-source-badge">
          {bill.disco} · {bill.charges.isFiler ? 'Filer (ATL)' : 'Non-Filer (s.235 tax applies ≥ Rs 25,000)'} ·{' '}
          source: {bill.source}
        </span>
      </div>

      {/* Hero Total + FCA Stamp */}
      <section className="bb-result-hero">
        <div>
          <div className="bb-hisab-badge">🧮 {pack.result.hisabLabel}</div>
          <h1>
            {pack.result.totalTitle}:{' '}
            <span className="bb-total-rs bb-money">Rs {bill.total.toLocaleString('en-PK')}</span>
          </h1>
          <p className="bb-result-meta">
            {bill.units} units · {bill.charges.slabLabel} · {bill.sanctionedLoadKw} kW (
            {bill.phase}-phase) · Effective:{' '}
            <strong className="bb-money">Rs {bill.charges.effectiveRatePerUnit}/unit</strong>
          </p>
        </div>

        <div className="bb-fca-stamp">
          <div className="bb-fca-title">📌 {pack.result.fcaStampTitle}</div>
          <strong className="bb-money">
            Rs{' '}
            {bill.charges.effectiveCategory === 'lifeline'
              ? '0.0000'
              : store.tariff.fca.ratePerUnit.toFixed(4)}
            /unit
          </strong>
          <small>
            {bill.charges.effectiveCategory === 'lifeline'
              ? 'Lifeline exempt from FCA & QTA'
              : `${store.tariff.fca.label} (valid ${store.tariff.fca.validTo})`}
          </small>
          <small>{store.tariff.fca.sroRef}</small>
        </div>
      </section>

      {bill.charges.touBlendedEstimate && (
        <div className="bb-alert bb-alert-amber" role="status">
          ⏱️{' '}
          <strong>
            ToU meter — exact bill needs peak/off-peak split; this figure uses the blended estimate
          </strong>{' '}
          (Peak Rs {store.tariff.touRates.peak} / Off-Peak Rs {store.tariff.touRates.offPeak}).
        </div>
      )}

      {bill.charges.effectiveCategory === 'lifeline' && (
        <div className="bb-alert bb-alert-teal">
          ℹ️ <strong>Lifeline:</strong> single-phase, up to 1 kW, 100 units or less in every month of
          the past year, not a ToU meter — no FCA/QTA/fixed charge.
        </div>
      )}

      {daysLate > 0 && (
        <div className="bb-alert bb-alert-danger" role="status">
          ⏰ <strong>Past Due Date ({bill.dueDate}, {daysLate} day(s) late):</strong> Estimated Late
          Payment Surcharge ({Math.round(lps.rate * 100)}% of electricity charges excluding taxes):{' '}
          <strong className="bb-money">+Rs {lps.amount.toLocaleString('en-PK')}</strong> → Total after
          due date: <strong className="bb-money">Rs {lps.totalAfterDueDate(bill.total).toLocaleString('en-PK')}</strong>.
        </div>
      )}

      {/* Action Buttons */}
      <section className="bb-action-bar">
        <button type="button" className="bb-btn bb-btn-teal" onClick={handleVoiceReadout}>
          <span aria-hidden="true">🔊</span>{' '}
          {isSpeaking ? pack.result.voiceStop : pack.result.voiceListen}
        </button>

        <a
          href={`https://wa.me/?text=${encodeURIComponent(buildShareText())}`}
          target="_blank"
          rel="noopener noreferrer"
          className="bb-btn bb-btn-primary"
        >
          <span aria-hidden="true">📲</span> {pack.result.whatsappShare}
        </a>

        <button type="button" className="bb-btn bb-btn-amber" onClick={() => void handleCopyShare()}>
          <span aria-hidden="true">📋</span>{' '}
          {shareCopied ? 'Link + Card Copied!' : pack.result.shareResult}
        </button>

        <button
          type="button"
          className="bb-btn bb-btn-outline"
          onClick={() => downloadReminderIcs(bill)}
        >
          <span aria-hidden="true">📅</span> Download reminder (.ics)
        </button>

        {crew?.detective.complaintWorthy && (
          <button
            type="button"
            className="bb-btn bb-btn-danger"
            onClick={() => void handleComplaint()}
          >
            <span aria-hidden="true">📄</span> {pack.result.complaintBtn}
          </button>
        )}
      </section>

      {voiceFallbackText && (
        <div className="bb-alert bb-alert-teal" role="status">
          <pre className="bb-pre-text">{voiceFallbackText}</pre>
        </div>
      )}

      {loggedComplaint && (
        <div className="bb-alert bb-alert-green">
          ✅ <strong>{pack.result.complaintLogged}:</strong> #{loggedComplaint.complaintNumber} via{' '}
          <strong>{loggedComplaint.channel}</strong> ({routing.subdivisionCode}). Next:{' '}
          {loggedComplaint.nextStep}
        </div>
      )}

      {/* What changed since last month */}
      {monthDelta && (
        <section className="bb-card">
          <h2>🔄 What Changed Since Last Checked Bill ({monthDelta.prevLabel})</h2>
          <div className="bb-kpi-grid-3">
            <div className="bb-kpi-box">
              <span>Units Delta</span>
              <strong className="bb-money">
                {monthDelta.unitsDiff >= 0 ? '+' : ''}
                {monthDelta.unitsDiff} units
              </strong>
            </div>
            <div className="bb-kpi-box">
              <span>FCA Delta</span>
              <strong className="bb-money">
                {monthDelta.fcaDiff >= 0 ? '+' : ''}Rs {monthDelta.fcaDiff.toFixed(2)}
              </strong>
            </div>
            <div className="bb-kpi-box">
              <span>Total Delta</span>
              <strong className="bb-money">
                {monthDelta.totalDiff >= 0 ? '+' : ''}Rs{' '}
                {monthDelta.totalDiff.toLocaleString('en-PK')}
              </strong>
              <small>{monthDelta.summary}</small>
            </div>
          </div>
        </section>
      )}

      {/* Animated Where Your Money Goes + Slab Meter */}
      <div className="bb-two-col">
        <section className="bb-card">
          <h2>📊 {pack.result.whereMoneyGoes}</h2>
          <div className="bb-bars-list">
            {moneyBars.map((bar) => (
              <div key={bar.key} className="bb-bar-row">
                <div className="bb-bar-head">
                  <span>{bar.label}</span>
                  <strong className="bb-money">
                    Rs{' '}
                    {bar.amount.toLocaleString('en-PK', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                </div>
                <div className="bb-bar-track">
                  <div
                    className="bb-bar-fill"
                    style={{
                      width: `${bar.pct}%`,
                      backgroundColor: BAR_COLORS[bar.key] ?? '#0f5132',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bb-card">
          <h2>🎯 {pack.result.slabMeterTitle}</h2>
          <p className="bb-slab-status">
            {slabLeft.unitsLeft !== null ? (
              <>
                {pack.result.unitsDoorPrefix}{' '}
                <strong className="bb-slab-num bb-money">{slabLeft.unitsLeft}</strong>{' '}
                {pack.result.unitsDoorSuffix} (at {slabLeft.nextSlabAt} units → Rs{' '}
                {slabLeft.nextSlabRate}/unit)
              </>
            ) : (
              <>{slabLeft.currentSlabLabel}</>
            )}
          </p>
          <div className="bb-slab-meter-track">
            <div className="bb-slab-meter-fill" style={{ width: `${slabMeterPct}%` }} />
          </div>

          {cliff && (
            <div className={`bb-cliff-box is-${cliff.level}`}>
              <strong>⚠️ {cliff.thresholdUnits}-Unit Cliff Alert:</strong> {cliff.message}
            </div>
          )}
        </section>
      </div>

      {/* Audit-First Calculation Breakdown Drawer */}
      <section className="bb-card">
        <div className="bb-drawer-header">
          <div>
            <h2>🧾 {pack.result.breakdownTitle}</h2>
            <small>
              {bill.charges.tariffSource} · Updated {bill.charges.tariffUpdatedAt} · Duty = Rs{' '}
              {bill.charges.duty.toFixed(2)} · No PTV line ·{' '}
              <Link to="/sources">Verify all sources →</Link>
            </small>
          </div>
          <button
            type="button"
            className="bb-btn bb-btn-outline"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
          >
            {drawerOpen ? '▲ Hide Math' : `▼ ${pack.result.breakdownToggle}`}
          </button>
        </div>

        {drawerOpen && (
          <div className="bb-breakdown-table">
            {bill.charges.perLine.map((line) => (
              <details key={line.key} className="bb-breakdown-row" open>
                <summary>
                  <span>{line.label}</span>
                  <strong className="bb-money">
                    Rs{' '}
                    {line.amount.toLocaleString('en-PK', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                </summary>
                <div className="bb-breakdown-rule">
                  <span>Rule: {line.rule}</span>
                  <span>Ref: {line.sroRef}</span>
                </div>
              </details>
            ))}
            <div className="bb-breakdown-total">
              <span>Computed Total (Exact Sum)</span>
              <strong className="bb-money">
                Rs{' '}
                {bill.total.toLocaleString('en-PK', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </strong>
            </div>
          </div>
        )}
      </section>

      {/* Collapsible Agent Trace Panel */}
      <section className="bb-card">
        <div className="bb-drawer-header">
          <div>
            <h2>🔍 Agent Trace (Engine → Narration)</h2>
            <small>
              {explainTrace
                ? explainTrace.note
                : 'AI narration not configured — template explanation shown'}
            </small>
          </div>
          <button
            type="button"
            className="bb-btn bb-btn-outline"
            onClick={() => setTraceOpen((v) => !v)}
            aria-expanded={traceOpen}
          >
            {traceOpen ? '▲ Hide Trace' : '▼ Inspect Agent Trace'}
          </button>
        </div>

        {traceOpen && (
          <div className="bb-breakdown-table">
            <div className="bb-qa-border">
              <strong>1. Deterministic Engine Output:</strong> Rs{' '}
              {bill.charges.total.toLocaleString('en-PK')} ({bill.units} units ·{' '}
              {bill.charges.effectiveCategory} · {bill.disco})
            </div>
            <div className="bb-qa-border">
              <strong>2. Model Call (/api/explain):</strong>{' '}
              {explainTrace?.source === 'model'
                ? 'Live Gemini narration returned (zero rupee figures overridden).'
                : 'Fallback active — AI narration not configured — template explanation shown.'}
            </div>
            <div className="bb-qa-border">
              <strong>3. Final Narration:</strong>{' '}
              {explainTrace?.narration ?? crew?.explainer.summary ?? '—'}
            </div>
          </div>
        )}
      </section>

      {/* Detective Verdict Card */}
      {crew && (
        <section
          className={`bb-card bb-detective-card ${
            crew.detective.complaintWorthy ? 'is-alert' : ''
          }`}
        >
          <h2>🕵️ {pack.result.detectiveTitle}</h2>
          <p className="bb-detective-headline">{crew.detective.headline}</p>

          {crew.detective.causes.length > 0 && (
            <div className="bb-causes-grid">
              {crew.detective.causes.map((cause) => (
                <div key={cause.id} className={`bb-cause-item severity-${cause.severity}`}>
                  <div className="bb-cause-head">
                    <strong>{cause.title}</strong>
                    {cause.rupeeImpact > 0 && (
                      <span className="bb-impact-chip bb-money">
                        Rs {cause.rupeeImpact.toLocaleString('en-PK')}
                      </span>
                    )}
                  </div>
                  <p>{cause.explanation}</p>
                </div>
              ))}
            </div>
          )}

          {crew.detective.complaintWorthy && (
            <div className="bb-routing-box">
              <h3>📮 Complaint Routing (Template + PDF · {routing.subdivisionCode})</h3>
              <p>
                Auto-selected channel: <strong>{routing.primaryChannel}</strong> · Helpline:{' '}
                {routing.helpline} · SMS: {routing.smsCode} · Portal: {routing.ccmsPortal}
              </p>
              <ul>
                {routing.evidenceChecklist.map((ev) => (
                  <li key={ev}>✓ {ev}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Conditional Cards: ToU, Minimum Bill, Arrears & Qist + LPS */}
      {bill.charges.touExplainer && (
        <section className="bb-card bb-conditional-card">
          <h2>⏱️ {pack.result.touTitle}</h2>
          <p>
            Time-of-Use rates:{' '}
            <strong className="bb-money">Peak Rs {bill.charges.touExplainer.peakRate}/unit</strong>{' '}
            ·{' '}
            <strong className="bb-money">
              Off-Peak Rs {bill.charges.touExplainer.offPeakRate}/unit
            </strong>{' '}
            · Fixed charge Rs {store.tariff.touRates.fixedChargePerKw ?? 675}/kW on max(50% load,
            MDI). Shift heavy appliances (water motor, AC, electric iron) out of evening peak hours
            to lower your bill.
          </p>
          <small>{bill.charges.touExplainer.sroRef}</small>
        </section>
      )}

      {bill.charges.minimumBillApplied && (
        <section className="bb-card bb-conditional-card">
          <h2>📌 {pack.result.minBillTitle}</h2>
          <p>
            No fixed charge applies on this connection, so the NEPRA minimum bill floor applies (
            <strong className="bb-money">Rs {store.tariff.minimumBill.singlePhase}</strong>{' '}
            single-phase /{' '}
            <strong className="bb-money">Rs {store.tariff.minimumBill.threePhase}</strong>{' '}
            three-phase).
          </p>
        </section>
      )}

      {(bill.arrears ?? 0) > 0 && (
        <section className="bb-card bb-conditional-card">
          <h2>
            💳 {pack.result.arrearsTitle} —{' '}
            <span className="bb-money">Rs {(bill.arrears ?? 0).toLocaleString('en-PK')}</span>
          </h2>
          <p>
            Arrears are unpaid dues from previous bills + surcharge. Late Payment Surcharge on
            current electricity charges (excl. taxes):{' '}
            <strong className="bb-money">
              5% within 3 days = +Rs {lpsWithin3.amount.toLocaleString('en-PK')}
            </strong>
            ;{' '}
            <strong className="bb-money">
              10% after 3 days = +Rs {lpsAfter3.amount.toLocaleString('en-PK')}
            </strong>
            .
          </p>
          <ul>
            <li>
              Visit your sub-division SDO / Revenue Officer <strong>BEFORE the due date</strong>{' '}
              with bill + CNIC + written request.
            </li>
            <li>
              Paying the 1st installment by due date avoids late payment surcharge; remaining
              installments carry <strong>14%/year markup</strong> (CSM 6.8).
            </li>
            <li>
              <strong>LESCO rule:</strong> Installments apply to <strong>arrears only</strong>, not
              current running bills (discretionary under CSM 6.8.3).
            </li>
          </ul>
        </section>
      )}

      {/* 6-Agent Crew Parallel Cards */}
      <section className="bb-section">
        <div className="bb-crew-header">
          <h2>🤖 {pack.result.crewTitle}</h2>
          <span className="bb-crew-status">
            {crewStepDone
              ? '✅ Deterministic crew complete (no live LLM rupee math)'
              : pack.result.crewRunning}
          </span>
        </div>

        <div className="bb-crew-pipeline">
          {[
            'Reader (OCR + validation)',
            'Explainer (template narration)',
            'Detective (rules)',
            'Planner (arithmetic)',
            'Solar (arithmetic)',
            'Reminder (schedule)',
          ].map((label) => (
            <span key={label} className={`bb-pipe-pill ${crewStepDone ? 'is-done' : ''}`}>
              {crewStepDone ? '✓ ' : '⏳ '}
              {label}
            </span>
          ))}
        </div>

        {crew && (
          <div className="bb-crew-grid">
            <article className="bb-agent-card">
              <div className="bb-agent-head">
                <h3>1. {crew.reader.title}</h3>
                <span className="bb-source-badge">OCR + validation</span>
              </div>
              <p>{crew.reader.summary}</p>
            </article>

            <article className="bb-agent-card">
              <div className="bb-agent-head">
                <h3>2. {crew.explainer.title}</h3>
                <span className="bb-source-badge">Template narration</span>
              </div>
              <p>{crew.explainer.summary}</p>
              <ul className="bb-explain-list">
                {crew.explainer.lineExplanations.map((item) => (
                  <li key={item.key}>{item.plainText}</li>
                ))}
              </ul>
            </article>

            <article className="bb-agent-card">
              <div className="bb-agent-head">
                <h3>3. Detective Agent</h3>
                <span className="bb-source-badge">Rules engine</span>
              </div>
              <p>{crew.detective.headline}</p>
            </article>

            <article className="bb-agent-card">
              <div className="bb-agent-head">
                <h3>4. Planner Agent</h3>
                <span className="bb-source-badge">Arithmetic · {crew.planner.targetUnits}u</span>
              </div>
              <p>{crew.planner.summary}</p>
              <div className="bb-appliance-list">
                {crew.planner.appliances.map((ap) => (
                  <div key={ap.name} className="bb-appliance-row">
                    <span>{ap.name}</span>
                    <span className="bb-money">
                      {ap.unitsPerMonth}u · Rs {ap.estimatedRsPerMonth.toLocaleString('en-PK')}
                    </span>
                  </div>
                ))}
              </div>
            </article>

            <article className="bb-agent-card">
              <div className="bb-agent-head">
                <h3>5. Solar Agent (2026 Net Billing)</h3>
                <span className="bb-source-badge">Arithmetic · {crew.solar.recommendedKw} kW</span>
              </div>
              <p>
                <strong>{crew.solar.estimatedCostRangeRs}</strong> · Gen:{' '}
                {crew.solar.monthlyGenerationRange} · Saving: ~Rs{' '}
                <span className="bb-money">
                  {crew.solar.estimatedMonthlySavingRs.toLocaleString('en-PK')}
                </span>
                /mo · Payback: {crew.solar.estimatedPaybackYears} · Export credit: Rs{' '}
                {crew.solar.exportRateRs}/u
              </p>
              <p className="bb-solar-advice">{crew.solar.advice}</p>
              <small className="bb-estimate-tag">{crew.solar.disclaimer}</small>
            </article>

            <article className="bb-agent-card">
              <div className="bb-agent-head">
                <h3>6. Reminder / Complaint</h3>
                <span className="bb-source-badge">Template + PDF</span>
              </div>
              <p>{crew.reminder.summary}</p>
              <small>
                Due: {crew.reminder.dueDate} · Check: {crew.reminder.suggestedMeterCheckDate}
              </small>
            </article>
          </div>
        )}
      </section>

      <div className="bb-bottom-nav-actions">
        <Link to={`/plan/${bill.id}`} className="bb-btn bb-btn-primary">
          📉 Open Full Savings Plan
        </Link>
        <Link to="/solar" className="bb-btn bb-btn-amber">
          ☀️ Full Solar 2026 Simulator
        </Link>
        <Link to="/guardian" className="bb-btn bb-btn-outline">
          🛡️ Mid-Month Guardian
        </Link>
        <Link to="/complaints" className="bb-btn bb-btn-outline">
          📮 Complaint Tracker
        </Link>
        <Link to="/ask" className="bb-btn bb-btn-teal">
          💬 {pack.result.askCrewBtn}
        </Link>
        <Link to="/upload" className="bb-btn bb-btn-outline">
          🔄 {pack.result.backUploadBtn}
        </Link>
      </div>
    </div>
  );
}
