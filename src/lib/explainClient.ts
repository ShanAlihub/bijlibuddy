import type { DetectiveDiagnosis } from './agents';
import type { LaunchLanguage } from './i18n';
import type { BillRecord } from './store';

export interface ExplainTraceResult {
  source: 'model' | 'template';
  narration: string;
  note: string;
  engineTotalRs: number;
}

/**
 * Calls /api/explain when deployed with a server-side GEMINI_API_KEY.
 * Falls back cleanly to deterministic template narration when no key is configured.
 * GUARANTEES: never mutates or overrides any rupee figure from calculateBill().
 */
export async function fetchExplainNarration(
  bill: BillRecord,
  diagnosis: DetectiveDiagnosis,
  lang: LaunchLanguage,
  templateFallback: string,
  fetcher: typeof fetch = fetch
): Promise<ExplainTraceResult> {
  const engineTotalRs = bill.charges.total;

  try {
    const res = await fetcher('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lang,
        disco: bill.disco,
        units: bill.units,
        effectiveCategory: bill.charges.effectiveCategory,
        total: bill.charges.total,
        energy: bill.charges.energy,
        fca: bill.charges.fca,
        qta: bill.charges.qta,
        debtSurcharge: bill.charges.debtSurcharge,
        fixedCharge: bill.charges.fixedCharge,
        gst: bill.charges.gst,
        causes: diagnosis.causes.map((c) => c.title),
      }),
    });

    if (!res.ok) {
      return {
        source: 'template',
        narration: templateFallback,
        note: 'AI narration not configured — template explanation shown',
        engineTotalRs,
      };
    }

    const payload = (await res.json()) as { available?: boolean; narration?: string };
    if (!payload.available || !payload.narration) {
      return {
        source: 'template',
        narration: templateFallback,
        note: 'AI narration not configured — template explanation shown',
        engineTotalRs,
      };
    }

    return {
      source: 'model',
      narration: payload.narration,
      note: `Gemini narration overlaid on deterministic engine total Rs ${engineTotalRs.toLocaleString('en-PK')}`,
      engineTotalRs,
    };
  } catch {
    return {
      source: 'template',
      narration: templateFallback,
      note: 'AI narration not configured — template explanation shown',
      engineTotalRs,
    };
  }
}
