import { useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../lib/LanguageContext';
import type { OcrParsedFields } from '../lib/ocr';
import { DISCO_LIST, loadStore, type DiscoName } from '../lib/store';

type UploadTab = 'manual' | 'sample' | 'reference' | 'photo';

const OFFICIAL_LESCO_URL = 'https://bill.pitc.com.pk/lescobill';

export default function UploadPage() {
  const { pack } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab: UploadTab =
    searchParams.get('tab') === 'sample'
      ? 'sample'
      : searchParams.get('tab') === 'reference'
        ? 'reference'
        : searchParams.get('tab') === 'photo'
          ? 'photo'
          : 'manual';

  const [activeTab, setActiveTab] = useState<UploadTab>(initialTab);
  const [disco, setDisco] = useState<DiscoName>('LESCO');

  // Primary 4-field manual entry state
  const [manualUnits, setManualUnits] = useState<string>('220');
  const [manualPrintedTotal, setManualPrintedTotal] = useState<string>('');
  const [manualRef, setManualRef] = useState<string>('');
  const [manualLoadKw, setManualLoadKw] = useState<string>('1');

  // Bonus OCR state
  const [privacyAgreed, setPrivacyAgreed] = useState<boolean>(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrStatus, setOcrStatus] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [dragOver, setDragOver] = useState<boolean>(false);

  // Reference-number lookup state
  const [refInput, setRefInput] = useState<string>('');
  const [refOpened, setRefOpened] = useState<boolean>(false);
  const [refCopied, setRefCopied] = useState<boolean>(false);

  const store = loadStore();

  const handleQuickManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigate('/confirm', {
      state: {
        source: 'manual' as const,
        disco,
        quickManual: {
          units: Math.max(0, Math.round(Number(manualUnits) || 0)),
          printedTotal: manualPrintedTotal ? Math.max(0, Math.round(Number(manualPrintedTotal))) : undefined,
          referenceNumber: manualRef.replace(/\D/g, ''),
          sanctionedLoadKw: Math.max(0.5, Number(manualLoadKw) || 1),
        },
      },
    });
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    if (!privacyAgreed) {
      setErrorMsg(pack.upload.privacyRequired);
      return;
    }

    setIsScanning(true);
    setOcrProgress(5);
    setOcrStatus(pack.upload.ocrCompressing);

    try {
      const { extractBillFromImage } = await import('../lib/ocr');
      const parsed: OcrParsedFields = await extractBillFromImage(file, (pct, status) => {
        setOcrProgress(pct);
        setOcrStatus(status);
      });
      navigate('/confirm', {
        state: {
          source: 'upload' as const,
          disco,
          ocrFields: parsed,
        },
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not read file. Use quick 4-field manual entry above.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const onFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFile(e.target.files?.[0]);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  const cleanRef = refInput.replace(/\D/g, '');
  const isRefValid = cleanRef.length === 14;

  const handleOpenOfficialLesco = () => {
    setErrorMsg('');
    if (!isRefValid) {
      setErrorMsg(pack.upload.refError);
      return;
    }
    window.open(OFFICIAL_LESCO_URL, '_blank', 'noopener,noreferrer');
    setRefOpened(true);
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>{pack.upload.title}</h1>
        <p>{pack.upload.subtitle}</p>
      </div>

      {/* DISCO Selector */}
      <section className="bb-card bb-form-stack">
        <div className="bb-form-grid">
          <label className="bb-field">
            <span>Select Your DISCO</span>
            <select
              value={disco}
              onChange={(e) => setDisco(e.target.value as DiscoName)}
              className="bb-input"
            >
              {DISCO_LIST.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <div className="bb-alert bb-alert-teal" style={{ alignSelf: 'end' }}>
            {disco === 'K-Electric'
              ? 'K-Electric: same national schedule (S.R.O. 279(I)/2026); KE-specific terms may differ — check your KE bill.'
              : 'Same national tariff for all DISCOs (S.R.O. 279(I)/2026).'}
          </div>
        </div>
      </section>

      <div className="bb-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'manual'}
          className={`bb-tab-btn ${activeTab === 'manual' ? 'is-active' : ''}`}
          onClick={() => {
            setActiveTab('manual');
            setErrorMsg('');
          }}
        >
          ✍️ Quick 4-Field Entry (Primary)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sample'}
          className={`bb-tab-btn ${activeTab === 'sample' ? 'is-active' : ''}`}
          onClick={() => {
            setActiveTab('sample');
            setErrorMsg('');
          }}
        >
          ⚡ {pack.upload.tabSample}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reference'}
          className={`bb-tab-btn ${activeTab === 'reference' ? 'is-active' : ''}`}
          onClick={() => {
            setActiveTab('reference');
            setErrorMsg('');
          }}
        >
          🔢 {pack.upload.tabReference}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'photo'}
          className={`bb-tab-btn ${activeTab === 'photo' ? 'is-active' : ''}`}
          onClick={() => {
            setActiveTab('photo');
            setErrorMsg('');
          }}
        >
          📷 Bonus: {pack.upload.tabPhoto} / PDF
        </button>
      </div>

      {errorMsg && (
        <div className="bb-alert bb-alert-danger" role="alert">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Primary Path: 4-Field Manual Entry */}
      {activeTab === 'manual' && (
        <form onSubmit={handleQuickManualSubmit} className="bb-card bb-form-stack">
          <h2>⚡ Quick 4-Field Bill Check (Fastest &amp; Most Accurate on Mobile)</h2>
          <div className="bb-form-grid">
            <label className="bb-field">
              <span>1. Units Consumed (kWh)</span>
              <input
                type="number"
                min={0}
                required
                value={manualUnits}
                onChange={(e) => setManualUnits(e.target.value)}
                className="bb-input"
              />
            </label>

            <label className="bb-field">
              <span>2. Printed Bill Total (Rs, optional — checks mismatch)</span>
              <input
                type="number"
                min={0}
                value={manualPrintedTotal}
                onChange={(e) => setManualPrintedTotal(e.target.value)}
                placeholder="e.g. 14296"
                className="bb-input"
              />
            </label>

            <label className="bb-field">
              <span>3. 14-Digit Reference Number (optional)</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={17}
                value={manualRef}
                onChange={(e) => setManualRef(e.target.value)}
                placeholder="e.g. 14112345678901"
                className="bb-input"
              />
            </label>

            <label className="bb-field">
              <span>4. Sanctioned Load (kW — ≥5 kW bills Time of Use)</span>
              <input
                type="number"
                min={0.5}
                max={50}
                step={0.5}
                required
                value={manualLoadKw}
                onChange={(e) => setManualLoadKw(e.target.value)}
                className="bb-input"
              />
            </label>
          </div>

          <button type="submit" className="bb-btn bb-btn-primary">
            ⚡ Continue to Confirm &amp; Run 6-Agent Crew
          </button>
        </form>
      )}

      {activeTab === 'sample' && (
        <section className="bb-card">
          <p className="bb-info-note">{pack.upload.sampleNote}</p>
          <div className="bb-sample-grid">
            {store.admin.sampleBills.map((sample) => (
              <article key={sample.id} className="bb-sample-card">
                <div className="bb-sample-top">
                  <span className="bb-source-badge">source: {sample.source}</span>
                  {sample.isEstimatedReading && (
                    <span className="bb-flag-badge">Estimated ("E") · {sample.readingDays}d</span>
                  )}
                </div>
                <h3>{sample.label}</h3>
                <div className="bb-sample-stats">
                  <span>{sample.units} units</span>
                  <span>{sample.category}</span>
                  <span>{sample.sanctionedLoadKw} kW</span>
                  <strong className="bb-money">Rs {sample.total.toLocaleString('en-PK')}</strong>
                </div>
                <div className="bb-sample-actions">
                  <button
                    type="button"
                    className="bb-btn bb-btn-primary"
                    onClick={() => navigate(`/result/${sample.id}`)}
                  >
                    <span aria-hidden="true">⚡</span> {pack.upload.sampleRunBtn}
                  </button>
                  <button
                    type="button"
                    className="bb-btn bb-btn-outline"
                    onClick={() => navigate(`/confirm?sample=${sample.id}`)}
                  >
                    <span aria-hidden="true">✏️</span> {pack.upload.sampleConfirmBtn}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'reference' && (
        <section className="bb-card bb-form-stack">
          <label className="bb-field">
            <span>{pack.upload.refLabel}</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={17}
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              placeholder={pack.upload.refPlaceholder}
              className="bb-input"
            />
          </label>

          <p className="bb-info-note">ℹ️ {pack.upload.refHonestNote}</p>

          <div className="bb-upload-btns">
            <button
              type="button"
              className="bb-btn bb-btn-primary"
              onClick={handleOpenOfficialLesco}
            >
              <span aria-hidden="true">🔗</span> Open official bill (PITC)
            </button>

            <button
              type="button"
              className="bb-btn bb-btn-outline"
              onClick={async () => {
                if (!isRefValid) {
                  setErrorMsg(pack.upload.refError);
                  return;
                }
                try {
                  await navigator.clipboard.writeText(cleanRef);
                  setRefCopied(true);
                  setTimeout(() => setRefCopied(false), 2000);
                } catch {
                  setRefCopied(false);
                }
              }}
            >
              <span aria-hidden="true">📋</span>{' '}
              {refCopied ? 'Reference Copied!' : 'Copy reference number'}
            </button>

            <button
              type="button"
              className="bb-btn bb-btn-amber"
              onClick={() => {
                if (isRefValid) setManualRef(cleanRef);
                setActiveTab('manual');
              }}
            >
              <span aria-hidden="true">📝</span> Bill dekh liya? Numbers yahan likhein
            </button>
          </div>

          {refOpened && (
            <div className="bb-alert bb-alert-teal">
              ✅ Official LESCO page opened in a new tab. Copy your units &amp; readings, then click{' '}
              <strong>{pack.upload.refContinueBtn}</strong>.
            </div>
          )}
        </section>
      )}

      {/* Bonus Path: Photo / PDF OCR */}
      {activeTab === 'photo' && (
        <section className="bb-card bb-form-stack">
          <div className="bb-privacy-box">
            <div className="bb-privacy-title">🔒 {pack.upload.privacyLine}</div>
            <label className="bb-checkbox-row">
              <input
                type="checkbox"
                checked={privacyAgreed}
                onChange={(e) => {
                  setPrivacyAgreed(e.target.checked);
                  if (e.target.checked) setErrorMsg('');
                }}
              />
              <span>{pack.upload.privacyConsent}</span>
            </label>
          </div>

          <div
            className={`bb-dropzone ${dragOver ? 'is-drag' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
          >
            <div className="bb-drop-icon" aria-hidden="true">
              📄
            </div>
            <p>{pack.upload.dropHint} (Supports JPG, PNG, and Page 1 of PDF files.)</p>

            <div className="bb-upload-btns">
              <label className="bb-btn bb-btn-primary">
                <span aria-hidden="true">📸</span> {pack.upload.cameraBtn}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={onFileInputChange}
                  className="bb-sr-input"
                />
              </label>

              <label className="bb-btn bb-btn-teal">
                <span aria-hidden="true">🖼️</span> {pack.upload.fileBtn} (Photo or PDF)
                <input
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  onChange={onFileInputChange}
                  className="bb-sr-input"
                />
              </label>
            </div>
          </div>

          {isScanning && (
            <div className="bb-ocr-progress" aria-live="polite">
              <div className="bb-crew-pulse">
                <span>🤖 Reader parh raha hai…</span>
                <strong>{ocrProgress}%</strong>
              </div>
              <div className="bb-progress-track">
                <div className="bb-progress-fill" style={{ width: `${ocrProgress}%` }} />
              </div>
              <small>{ocrStatus}</small>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
