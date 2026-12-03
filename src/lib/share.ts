import type { BillRecord } from './store';
import { calculateBill, type ConsumerCategory, type MeterPhase } from './tariff';
import type { TariffTable } from './tariffTable';

interface ShareableBillPayload {
  v: 1;
  d: string; // disco
  m: string; // month
  u: number; // units
  c: ConsumerCategory;
  k: number; // sanctionedLoadKw
  f: boolean; // isFiler
  p: MeterPhase;
  t?: boolean; // tou
  pk?: number; // peakUnits
  op?: number; // offPeakUnits
  md?: number; // mdiKw
  pt?: number; // printedTotal
  e?: boolean; // isEstimatedReading
  rd?: number; // readingDays
  ar?: number; // arrears
  dd?: string; // dueDate
  pr?: number; // prevReading
  ps?: number; // presentReading
  rn?: string; // referenceNumber
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64u: string): string {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes a BillRecord's deterministic inputs into a compact base64url string
 * for sharing via `#/r/<encoded>` (totals are always recomputed by calculateBill).
 */
export function encodeBillShareToken(bill: BillRecord): string {
  const payload: ShareableBillPayload = {
    v: 1,
    d: bill.disco,
    m: bill.month,
    u: bill.units,
    c: bill.category,
    k: bill.sanctionedLoadKw,
    f: bill.isFiler,
    p: bill.phase,
    ...(bill.tou ? { t: true } : {}),
    ...(bill.peakUnits !== undefined ? { pk: bill.peakUnits } : {}),
    ...(bill.offPeakUnits !== undefined ? { op: bill.offPeakUnits } : {}),
    ...(bill.mdiKw !== undefined ? { md: bill.mdiKw } : {}),
    ...(bill.printedTotal !== undefined ? { pt: bill.printedTotal } : {}),
    ...(bill.isEstimatedReading ? { e: true } : {}),
    ...(bill.readingDays ? { rd: bill.readingDays } : {}),
    ...(bill.arrears ? { ar: bill.arrears } : {}),
    dd: bill.dueDate,
    pr: bill.prevReading,
    ps: bill.presentReading,
    ...(bill.referenceNumber ? { rn: bill.referenceNumber } : {}),
  };
  return toBase64Url(JSON.stringify(payload));
}

/**
 * Decodes a `#/r/<encoded>` token and recomputes every rupee deterministically.
 */
export function decodeBillShareToken(
  token: string,
  tariff: TariffTable
): BillRecord | null {
  try {
    const raw = fromBase64Url(token);
    const p = JSON.parse(raw) as ShareableBillPayload;
    if (!p || p.v !== 1 || typeof p.u !== 'number') return null;

    const charges = calculateBill(
      {
        units: p.u,
        category: p.c ?? 'unprotected',
        sanctionedLoadKw: p.k ?? 1,
        isFiler: p.f ?? true,
        phase: p.p ?? 'single',
        tou: p.t,
        peakUnits: p.pk,
        offPeakUnits: p.op,
        mdiKw: p.md,
      },
      tariff
    );

    return {
      id: `shared-${p.u}-${p.m}`,
      label: `Shared Bill — ${charges.units} units (${charges.effectiveCategory})`,
      month: p.m || '2026-11',
      disco: p.d || 'LESCO',
      referenceNumber: p.rn,
      units: charges.units,
      prevReading: p.pr ?? 0,
      presentReading: p.ps ?? charges.units,
      category: p.c ?? 'unprotected',
      sanctionedLoadKw: charges.sanctionedLoadKw,
      isFiler: charges.isFiler,
      phase: charges.phase,
      tou: charges.tou,
      peakUnits: charges.peakUnits,
      offPeakUnits: charges.offPeakUnits,
      mdiKw: charges.mdiKw,
      printedTotal: p.pt,
      isEstimatedReading: p.e,
      readingDays: p.rd,
      arrears: p.ar,
      charges,
      total: charges.total,
      dueDate: p.dd || '2026-12-15',
      source: 'manual',
      ocrConfirmed: true,
      createdAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
