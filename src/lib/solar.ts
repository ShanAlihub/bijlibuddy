import type { BillRecord } from './store';
import type { TariffTable } from './tariffTable';
import { calculateBill } from './tariff';

export interface SolarSimulatorResult {
  recommendedKw: number;
  monthlyUnitsTarget: number;
  minGenUnits: number;
  maxGenUnits: number;
  avgGenUnits: number;
  exportRateRs: number;
  importRateRs: number;
  importRangeLabel: string;
  gridTiedCostLowRs: number;
  gridTiedCostHighRs: number;
  hybridBatteryCostLowRs: number;
  hybridBatteryCostHighRs: number;
  gridTiedMonthlySavingRs: number;
  hybridMonthlySavingRs: number;
  gridTiedPaybackYears: string;
  hybridPaybackYears: string;
  recommendation: 'grid-tied' | 'hybrid-battery';
  recommendationReason: string;
}

export interface VendorQuoteVerdict {
  totalQuoteRs: number;
  systemKw: number;
  batteryQuoteRs: number;
  perKwPriceRs: number;
  typicalPerKwLow: number;
  typicalPerKwHigh: number;
  verdict: 'within-range' | 'above-range' | 'below-range';
  verdictLabel: string;
  batteryVerdict: string;
}

export interface LoadShiftItem {
  appliance: string;
  watts: number;
  recommendedWindow: string;
  why: string;
}

/**
 * Deterministic 2026 NEPRA Net-Billing (S.R.O. 251(I)/2026) Solar Sizer &
 * Grid-Tied vs Hybrid-Battery ROI comparison.
 * All figures are clearly labelled estimates.
 */
export function computeSolarAnalysis(
  monthlyUnits: number,
  bill: BillRecord | null,
  tariff: TariffTable
): SolarSimulatorResult {
  const cleanUnits = Math.max(50, Math.round(monthlyUnits || 300));
  // 1 kW generates ~120–150 units/month (135 midpoint)
  const recommendedKw = Math.max(1, Math.min(15, Math.ceil(cleanUnits / 135)));
  const minGenUnits = recommendedKw * 120;
  const maxGenUnits = recommendedKw * 150;
  const avgGenUnits = recommendedKw * 135;

  const computedBill =
    bill?.charges ??
    calculateBill(
      {
        units: cleanUnits,
        category: cleanUnits <= 200 ? 'protected' : 'unprotected',
        sanctionedLoadKw: Math.max(1, Math.ceil(recommendedKw / 2)),
        isFiler: true,
        phase: 'single',
      },
      tariff
    );

  const importRateRs =
    computedBill.effectiveRatePerUnit > 0 ? computedBill.effectiveRatePerUnit : 42;
  const exportRateRs = 8.13; // NEPRA reference figure 2026 (S.R.O. 1501(I)/2026; press quoted Rs 10–11)

  // Typical 2026 Pakistan estimates:
  // On-grid: ~Rs 1.2–1.8 lakh/kW (5 kW ≈ Rs 6–9 lakh)
  // Hybrid + LiFePO4 battery: ~Rs 1.75–2.35 lakh/kW
  const gridTiedCostLowRs = recommendedKw * 120000;
  const gridTiedCostHighRs = recommendedKw * 180000;
  const gridMidCost = (gridTiedCostLowRs + gridTiedCostHighRs) / 2;

  const hybridBatteryCostLowRs = recommendedKw * 175000;
  const hybridBatteryCostHighRs = recommendedKw * 235000;
  const hybridMidCost = (hybridBatteryCostLowRs + hybridBatteryCostHighRs) / 2;

  // Grid-tied: ~55% daytime self-consumption (offsets importRate), ~45% exported @ Rs 8.13
  const gridSelfUnits = Math.min(cleanUnits, avgGenUnits * 0.55);
  const gridExportUnits = Math.max(0, avgGenUnits - gridSelfUnits);
  const gridTiedMonthlySavingRs = Math.round(
    Math.min(computedBill.total, gridSelfUnits * importRateRs) +
      gridExportUnits * exportRateRs
  );

  // Hybrid battery: shifts ~85% of generation to self-consumption (day + evening), ~15% exported
  const hybridSelfUnits = Math.min(cleanUnits, avgGenUnits * 0.85);
  const hybridExportUnits = Math.max(0, avgGenUnits - hybridSelfUnits);
  const hybridMonthlySavingRs = Math.round(
    Math.min(computedBill.total, hybridSelfUnits * importRateRs) +
      hybridExportUnits * exportRateRs
  );

  const gridAnnual = Math.max(1, gridTiedMonthlySavingRs * 12);
  const hybridAnnual = Math.max(1, hybridMonthlySavingRs * 12);

  const gridPayLow = +(gridMidCost / (gridAnnual * 1.15)).toFixed(1);
  const gridPayHigh = +(gridMidCost / (gridAnnual * 0.85)).toFixed(1);
  const hybridPayLow = +(hybridMidCost / (hybridAnnual * 1.15)).toFixed(1);
  const hybridPayHigh = +(hybridMidCost / (hybridAnnual * 0.85)).toFixed(1);

  const gridMidPayback = gridMidCost / gridAnnual;
  const hybridMidPayback = hybridMidCost / hybridAnnual;

  const recommendation: 'grid-tied' | 'hybrid-battery' =
    cleanUnits >= 350 || importRateRs >= 44 ? 'hybrid-battery' : 'grid-tied';

  const recommendationReason =
    recommendation === 'hybrid-battery'
      ? `At ~${cleanUnits} units/month (effective import ~Rs ${importRateRs.toFixed(0)}/unit vs NEPRA export credit Rs ${exportRateRs}/unit), storing evening power with a hybrid battery captures full Rs 37–55/unit avoided imports instead of selling at Rs ${exportRateRs}/unit.`
      : `At ~${cleanUnits} units/month, a lean ${recommendedKw} kW grid-tied system focused on daytime load shifting pays back faster (~${gridPayLow}–${gridPayHigh} years) without heavy battery capex.`;

  return {
    recommendedKw,
    monthlyUnitsTarget: cleanUnits,
    minGenUnits,
    maxGenUnits,
    avgGenUnits,
    exportRateRs,
    importRateRs,
    importRangeLabel: 'Rs 37–55/unit',
    gridTiedCostLowRs,
    gridTiedCostHighRs,
    hybridBatteryCostLowRs,
    hybridBatteryCostHighRs,
    gridTiedMonthlySavingRs,
    hybridMonthlySavingRs,
    gridTiedPaybackYears: `${gridPayLow}–${gridPayHigh} yrs (mid ${gridMidPayback.toFixed(1)})`,
    hybridPaybackYears: `${hybridPayLow}–${hybridPayHigh} yrs (mid ${hybridMidPayback.toFixed(1)})`,
    recommendation,
    recommendationReason,
  };
}

/**
 * Checks a pasted solar vendor quote against typical 2026 Pakistani per-kW ranges.
 */
export function evaluateVendorQuote(
  totalQuoteRs: number,
  systemKw: number,
  batteryQuoteRs = 0
): VendorQuoteVerdict {
  const kw = Math.max(1, systemKw || 1);
  const battery = Math.max(0, batteryQuoteRs || 0);
  const solarOnlyQuote = Math.max(0, totalQuoteRs - battery);
  const perKwPriceRs = Math.round(solarOnlyQuote / kw);

  const typicalPerKwLow = 120000;
  const typicalPerKwHigh = 180000;

  let verdict: VendorQuoteVerdict['verdict'] = 'within-range';
  let verdictLabel = 'Within typical market range (Rs 1.2–1.8 lakh/kW estimate)';

  if (perKwPriceRs > typicalPerKwHigh) {
    verdict = 'above-range';
    verdictLabel = `Above typical range (Rs ${(perKwPriceRs / 100000).toFixed(2)} lakh/kW vs Rs 1.2–1.8 lakh/kW) — negotiate or get 2 more written quotes.`;
  } else if (perKwPriceRs < typicalPerKwLow) {
    verdict = 'below-range';
    verdictLabel = `Below typical range (Rs ${(perKwPriceRs / 100000).toFixed(2)} lakh/kW) — verify Tier-1 panel serials, inverter warranty, and earthing/wiring scope.`;
  }

  let batteryVerdict = 'No battery included (on-grid quote).';
  if (battery > 0) {
    if (battery > 450000) {
      batteryVerdict = `Battery quote Rs ${battery.toLocaleString('en-PK')} — verify kWh capacity (typical 5 kWh LiFePO4 ≈ Rs 2.4–3.6 lakh estimate).`;
    } else if (battery < 120000) {
      batteryVerdict = `Battery quote Rs ${battery.toLocaleString('en-PK')} — check if tubular lead-acid vs LiFePO4 (tubular has shorter cycle life).`;
    } else {
      batteryVerdict = `Battery quote Rs ${battery.toLocaleString('en-PK')} is in a reasonable range — confirm cycle warranty (estimate).`;
    }
  }

  return {
    totalQuoteRs,
    systemKw: kw,
    batteryQuoteRs: battery,
    perKwPriceRs,
    typicalPerKwLow,
    typicalPerKwHigh,
    verdict,
    verdictLabel,
    batteryVerdict,
  };
}

export const SOLAR_LOAD_SHIFT_PLAN: LoadShiftItem[] = [
  {
    appliance: 'Water Pump / Tank Motor (1 HP)',
    watts: 750,
    recommendedWindow: '11:00 AM – 2:30 PM',
    why: 'Fill overhead tanks during peak sun hours so pump never draws Rs 37–55/unit evening grid power.',
  },
  {
    appliance: 'Inverter AC (1.5 Ton, daytime pre-cool)',
    watts: 1200,
    recommendedWindow: '12:00 PM – 4:00 PM @ 26°C',
    why: 'Pre-cool rooms on solar directly instead of exporting at Rs 8.13/unit and buying back at night.',
  },
  {
    appliance: 'Washing Machine & Ironing',
    watts: 1000,
    recommendedWindow: '10:30 AM – 3:30 PM',
    why: 'High resistive loads (iron/heater) eat battery quickly at night; run directly off midday panels.',
  },
];
