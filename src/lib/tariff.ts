import { DEFAULT_TARIFF_TABLE, type SlabRate, type TariffTable } from './tariffTable';

export type ConsumerCategory = 'protected' | 'unprotected' | 'lifeline';
export type MeterPhase = 'single' | 'three';

export interface BillCalculationInput {
  units: number;
  category: ConsumerCategory;
  sanctionedLoadKw?: number;
  isFiler?: boolean; // Defaults to false (non-filer) unless user confirms ATL status
  phase?: MeterPhase;
  tou?: boolean;
  peakUnits?: number;
  offPeakUnits?: number;
  mdiKw?: number;
  disco?: string;
  billMonth?: string; // YYYY-MM, defaults to current month
  history6Months?: number[];
  history12Months?: number[];
}

export interface BillLineItem {
  key:
    | 'energy'
    | 'fca'
    | 'qta'
    | 'debtSurcharge'
    | 'fixedCharge'
    | 'minimumBill'
    | 'gst'
    | 'duty'
    | 'incomeTax'
    | 'rounding';
  label: string;
  amount: number;
  rule: string;
  sroRef: string;
}

export interface BillBreakdown {
  units: number;
  disco: string;
  billMonth: string;
  requestedCategory: ConsumerCategory;
  effectiveCategory: ConsumerCategory;
  eligibilityNote?: string;
  adjustmentWarnings: string[];
  sanctionedLoadKw: number;
  phase: MeterPhase;
  isFiler: boolean;
  tou: boolean;
  isTouBilled: boolean;
  touBlendedEstimate: boolean;
  peakUnits?: number;
  offPeakUnits?: number;
  mdiKw?: number;
  slabLabel: string;
  slabRatePerUnit: number;
  energy: number;
  fca: number;
  qta: number;
  debtSurcharge: number;
  fixedCharge: number;
  minimumBillApplied: boolean;
  minimumBillTopUp: number;
  taxableSubtotal: number;
  gst: number;
  duty: number;
  incomeTax: number;
  roundingAdjustment: number;
  total: number;
  effectiveRatePerUnit: number;
  perLine: BillLineItem[];
  touExplainer?: {
    peakRate: number;
    offPeakRate: number;
    sroRef: string;
  };
  tariffVersion: string;
  tariffSource: string;
  tariffUpdatedAt: string;
}

export interface SlabInfo {
  slab: SlabRate;
  effectiveCategory: ConsumerCategory;
  tierIndex: number;
  isTelescopic: boolean;
  slabsInCategory: SlabRate[];
}

export interface UnitsLeftInfo {
  effectiveCategory: ConsumerCategory;
  currentSlabLabel: string;
  currentRate: number;
  nextSlabAt: number | null;
  unitsLeft: number | null;
  nextSlabRate: number | null;
  nextSlabLabel: string | null;
}

export interface CliffWarning {
  level: 'safe' | 'watch' | 'danger' | 'crossed';
  thresholdUnits: number;
  unitsRemaining: number;
  message: string;
  projectedBillAtCurrent: number;
  projectedBillAtNextUnit: number;
  jumpRs: number;
}

export interface ProtectedStatusDetail {
  isProtected: boolean;
  monthsProvided: number;
  monthsEvaluated: number;
  consecutiveMonthsUnderLimit: number;
  monthsNeededToRestore: number;
  breakingMonthIndex: number | null;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function sanitizeUnits(units: number): number {
  if (!Number.isFinite(units) || units <= 0) return 0;
  return Math.round(units);
}

/**
 * Evaluates full NEPRA eligibility gates (phase, load, ToU, and history):
 * - Lifeline: single-phase AND sanctionedLoadKw <= 1 AND units <= 100 AND not ToU AND 12m history <= 100
 * - Protected: non-ToU AND sanctionedLoadKw < 5 AND units <= 200 AND 6m history <= 200
 */
function resolveCategoryWithGates(input: {
  units: number;
  category: ConsumerCategory;
  sanctionedLoadKw: number;
  phase: MeterPhase;
  tou: boolean;
  history6Months?: number[];
  history12Months?: number[];
}): { effectiveCategory: ConsumerCategory; eligibilityNote?: string } {
  const { units, category, sanctionedLoadKw, phase, tou, history6Months, history12Months } = input;

  if (sanctionedLoadKw >= 5 || tou) {
    if (category === 'lifeline' || category === 'protected') {
      return {
        effectiveCategory: 'unprotected',
        eligibilityNote: `Connections with load ≥ 5 kW or ToU meters are not eligible for ${category} rates — billed as unprotected/ToU.`,
      };
    }
    return { effectiveCategory: 'unprotected' };
  }

  const protectedEligibleByHistory =
    history6Months === undefined || history6Months.length === 0 || isProtected(history6Months);

  const canBeProtected =
    sanctionedLoadKw < 5 && !tou && units <= 200 && protectedEligibleByHistory;

  if (category === 'lifeline') {
    const history12Failed =
      Array.isArray(history12Months) &&
      history12Months.length > 0 &&
      history12Months.some((u) => !Number.isFinite(u) || u > 100);

    const reasons: string[] = [];
    if (phase !== 'single') reasons.push('3-phase connection');
    if (sanctionedLoadKw > 1) reasons.push(`${sanctionedLoadKw} kW load (> 1 kW)`);
    if (units > 100) reasons.push(`${units} units (> 100)`);
    if (history12Failed) reasons.push('past 12-month history exceeded 100 units');

    if (reasons.length > 0) {
      const targetCat: ConsumerCategory = canBeProtected ? 'protected' : 'unprotected';
      return {
        effectiveCategory: targetCat,
        eligibilityNote: `${reasons.join(' / ')} cannot be lifeline — billed as ${targetCat}.`,
      };
    }
    return { effectiveCategory: 'lifeline' };
  }

  if (category === 'protected') {
    if (units > 200) {
      return {
        effectiveCategory: 'unprotected',
        eligibilityNote: `Usage (${units} units) exceeded 200 units — billed as unprotected.`,
      };
    }
    if (!protectedEligibleByHistory) {
      return {
        effectiveCategory: 'unprotected',
        eligibilityNote:
          'Protected status requires ≤200 units in EACH of the last 6 months — billed as unprotected.',
      };
    }
    return { effectiveCategory: 'protected' };
  }

  return { effectiveCategory: 'unprotected' };
}

function findSlabIndex(units: number, slabs: SlabRate[]): number {
  const idx = slabs.findIndex(
    (s) => units >= s.minUnits && (s.maxUnits === null || units <= s.maxUnits)
  );
  return idx >= 0 ? idx : slabs.length - 1;
}

/**
 * Returns the active NEPRA slab and billing category for the given unit count and connection gates.
 */
export function slabFor(
  units: number,
  category: ConsumerCategory,
  tariff: TariffTable = DEFAULT_TARIFF_TABLE,
  sanctionedLoadKw = 1,
  phase: MeterPhase = 'single',
  tou = false
): SlabInfo {
  const cleanUnits = sanitizeUnits(units);
  const { effectiveCategory } = resolveCategoryWithGates({
    units: cleanUnits,
    category,
    sanctionedLoadKw,
    phase,
    tou,
  });

  const slabsInCategory =
    effectiveCategory === 'protected'
      ? tariff.protectedSlabs
      : effectiveCategory === 'lifeline'
        ? tariff.lifelineSlabs
        : tariff.unprotectedSlabs;

  const tierIndex = findSlabIndex(cleanUnits, slabsInCategory);
  return {
    slab: slabsInCategory[tierIndex],
    effectiveCategory,
    tierIndex,
    isTelescopic: effectiveCategory === 'protected',
    slabsInCategory,
  };
}

/**
 * Protected status requires <= 200 units in EACH of the last 6 consecutive months
 * (never an average). Requires at least 6 months of history.
 */
export function isProtected(history6Months: number[]): boolean {
  if (!Array.isArray(history6Months) || history6Months.length < 6) {
    return false;
  }
  const lastSix = history6Months.slice(-6);
  return lastSix.every((u) => Number.isFinite(u) && u >= 0 && u <= 200);
}

/**
 * Returns detailed protected-status diagnostics.
 */
export function protectedStatusDetail(
  history6Months: number[]
): ProtectedStatusDetail {
  const recent = Array.isArray(history6Months) ? history6Months.slice(-6) : [];
  let consecutive = 0;
  let breakingMonthIndex: number | null = null;

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const val = recent[i];
    if (Number.isFinite(val) && val >= 0 && val <= 200) {
      consecutive += 1;
    } else {
      breakingMonthIndex = i;
      break;
    }
  }

  const qualified = recent.length === 6 && consecutive === 6;
  return {
    isProtected: qualified,
    monthsProvided: history6Months.length,
    monthsEvaluated: recent.length,
    consecutiveMonthsUnderLimit: consecutive,
    monthsNeededToRestore: qualified ? 0 : Math.max(0, 6 - consecutive),
    breakingMonthIndex,
  };
}

function computeEnergyCost(
  units: number,
  slabInfo: SlabInfo,
  tariff: TariffTable
): { amount: number; rule: string } {
  if (units === 0) {
    return {
      amount: 0,
      rule: '0 units consumed — energy charge Rs 0',
    };
  }

  if (slabInfo.effectiveCategory === 'protected') {
    const firstSlab = tariff.protectedSlabs[0];
    const secondSlab = tariff.protectedSlabs[1];
    if (units <= (firstSlab.maxUnits ?? 100)) {
      const amount = round2(units * firstSlab.ratePerUnit);
      return {
        amount,
        rule: `${units} × Rs ${firstSlab.ratePerUnit.toFixed(2)}/unit (Protected 1–100)`,
      };
    }
    const tier1Units = firstSlab.maxUnits ?? 100;
    const tier2Units = units - tier1Units;
    const amount = round2(
      tier1Units * firstSlab.ratePerUnit + tier2Units * secondSlab.ratePerUnit
    );
    return {
      amount,
      rule: `${tier1Units} × Rs ${firstSlab.ratePerUnit.toFixed(2)} + ${tier2Units} × Rs ${secondSlab.ratePerUnit.toFixed(2)} (Protected telescopic)`,
    };
  }

  const amount = round2(units * slabInfo.slab.ratePerUnit);
  const categoryWord =
    slabInfo.effectiveCategory === 'lifeline' ? 'Lifeline' : 'Unprotected';
  return {
    amount,
    rule: `${units} × Rs ${slabInfo.slab.ratePerUnit.toFixed(2)}/unit (${categoryWord} — slab rate applies to all units)`,
  };
}

/**
 * Checks whether billMonth (YYYY-MM) falls past the tariff table's FCA/QTA validity.
 */
function checkAdjustmentExpiry(
  billMonth: string,
  tariff: TariffTable
): string[] {
  const warnings: string[] = [];
  if (tariff.fca.validTo && billMonth > tariff.fca.validTo) {
    warnings.push(
      `FCA Rs ${tariff.fca.ratePerUnit.toFixed(4)} expired ${tariff.fca.validTo} — confirm the current month's FCA; admin can update it.`
    );
  }
  if (tariff.qta.validTo && billMonth > tariff.qta.validTo) {
    warnings.push(
      `QTA Rs ${tariff.qta.ratePerUnit.toFixed(4)} expired ${tariff.qta.validTo} — confirm the current month's QTA; admin can update it.`
    );
  }
  return warnings;
}

/**
 * Pure deterministic electricity bill calculation under NEPRA S.R.O. 279(I)/2026.
 * - isFiler defaults to FALSE (non-filer) unless explicitly confirmed true.
 * - Full category eligibility gates enforce phase, load, ToU, and history.
 * - Lifeline pays 0 FCA, 0 QTA, 0 debt surcharge, 0 fixed charge.
 * - Sanctioned load >= 5 kW bills Time of Use (ToU).
 * - K-Electric applies 1.5% electricity duty and labels debt surcharge as "PHL".
 * - No PTV fee line anywhere (removed July 2025).
 */
export function calculateBill(
  input: BillCalculationInput,
  tariff: TariffTable = DEFAULT_TARIFF_TABLE
): BillBreakdown {
  const disco = input.disco || 'LESCO';
  const billMonth = input.billMonth || new Date().toISOString().slice(0, 7);
  const sanctionedLoadKw =
    input.sanctionedLoadKw !== undefined &&
    Number.isFinite(input.sanctionedLoadKw) &&
    input.sanctionedLoadKw >= 0
      ? input.sanctionedLoadKw
      : 1;
  // Safe default: non-filer unless consumer explicitly confirms ATL filer status
  const isFiler = input.isFiler ?? false;
  const phase: MeterPhase = input.phase ?? 'single';
  const isTouBilled = sanctionedLoadKw >= 5;
  const tou = isTouBilled || (input.tou ?? false);

  const hasSplit =
    isTouBilled &&
    (input.peakUnits !== undefined || input.offPeakUnits !== undefined);
  const peakUnits = hasSplit ? sanitizeUnits(input.peakUnits ?? 0) : undefined;
  const offPeakUnits = hasSplit ? sanitizeUnits(input.offPeakUnits ?? 0) : undefined;
  const units = hasSplit
    ? (peakUnits ?? 0) + (offPeakUnits ?? 0)
    : sanitizeUnits(input.units);

  const gate = resolveCategoryWithGates({
    units,
    category: input.category,
    sanctionedLoadKw,
    phase,
    tou: input.tou ?? false,
    history6Months: input.history6Months,
    history12Months: input.history12Months,
  });
  const effectiveCategory = gate.effectiveCategory;

  const slabsInCategory =
    effectiveCategory === 'protected'
      ? tariff.protectedSlabs
      : effectiveCategory === 'lifeline'
        ? tariff.lifelineSlabs
        : tariff.unprotectedSlabs;
  const tierIndex = findSlabIndex(units, slabsInCategory);
  const slab = slabsInCategory[tierIndex];
  const slabInfo: SlabInfo = {
    slab,
    effectiveCategory,
    tierIndex,
    isTelescopic: effectiveCategory === 'protected',
    slabsInCategory,
  };

  let energy = 0;
  let energyRule = '';
  let slabLabel = slab.label;
  let slabRatePerUnit = slab.ratePerUnit;
  let touBlendedEstimate = false;
  let fixedCharge = 0;
  let fixedRule = '';
  let effectiveMdiKw: number | undefined;

  if (isTouBilled) {
    const touFixedPerKw = tariff.touRates.fixedChargePerKw ?? 675;
    const minLoadKw = round2(0.5 * sanctionedLoadKw);
    const providedMdi =
      input.mdiKw !== undefined && Number.isFinite(input.mdiKw) && input.mdiKw >= 0
        ? input.mdiKw
        : minLoadKw;
    effectiveMdiKw = Math.max(minLoadKw, providedMdi);
    fixedCharge = round2(touFixedPerKw * effectiveMdiKw);
    fixedRule = `Rs ${touFixedPerKw}/kW × max(50% of ${sanctionedLoadKw} kW = ${minLoadKw}, MDI ${providedMdi} kW) = ${effectiveMdiKw} kW`;

    if (hasSplit) {
      const p = peakUnits ?? 0;
      const o = offPeakUnits ?? 0;
      energy = round2(p * tariff.touRates.peak + o * tariff.touRates.offPeak);
      energyRule = `${p} peak × Rs ${tariff.touRates.peak.toFixed(2)} + ${o} off-peak × Rs ${tariff.touRates.offPeak.toFixed(2)} (ToU S.R.O. 279(I)/2026)`;
      slabRatePerUnit = units > 0 ? round2(energy / units) : tariff.touRates.offPeak;
      slabLabel = `ToU ≥5 kW (${p} peak / ${o} off-peak)`;
    } else {
      touBlendedEstimate = true;
      const blendedRate = round2((tariff.touRates.peak + tariff.touRates.offPeak) / 2);
      energy = round2(units * blendedRate);
      energyRule =
        units === 0
          ? '0 units consumed — energy charge Rs 0'
          : `ToU meter — exact bill needs peak/off-peak split; blended estimate ${units} × Rs ${blendedRate.toFixed(2)}/unit`;
      slabRatePerUnit = blendedRate;
      slabLabel = 'ToU ≥5 kW (Blended Estimate)';
    }
  } else {
    const energyCalc = computeEnergyCost(units, slabInfo, tariff);
    energy = energyCalc.amount;
    energyRule = energyCalc.rule;

    fixedCharge =
      effectiveCategory === 'lifeline'
        ? 0
        : round2(slab.fixedChargePerKw * sanctionedLoadKw);
    fixedRule =
      effectiveCategory === 'lifeline'
        ? 'Lifeline consumers exempt from fixed charge'
        : `${sanctionedLoadKw} kW × Rs ${slab.fixedChargePerKw}/kW (${slab.label})`;
  }

  // Lifeline pays NO FCA and NO QTA (S.R.O. 279(I)/2026 / pakera / FESCO / qaaf)
  const fca = effectiveCategory === 'lifeline' ? 0 : round2(units * tariff.fca.ratePerUnit);
  const qta = effectiveCategory === 'lifeline' ? 0 : round2(units * tariff.qta.ratePerUnit);

  const debtRate =
    effectiveCategory === 'protected'
      ? tariff.debtSurcharge.protected
      : effectiveCategory === 'lifeline'
        ? tariff.debtSurcharge.lifeline
        : tariff.debtSurcharge.unprotected;
  const debtSurcharge = round2(units * debtRate);

  const preMinSubtotal = round2(
    energy + fca + qta + debtSurcharge + fixedCharge
  );

  const minBillThreshold =
    phase === 'three'
      ? tariff.minimumBill.threePhase
      : tariff.minimumBill.singlePhase;

  const minimumBillApplied =
    fixedCharge === 0 && preMinSubtotal < minBillThreshold;
  const minimumBillTopUp = minimumBillApplied
    ? round2(minBillThreshold - preMinSubtotal)
    : 0;

  const taxableSubtotal = round2(preMinSubtotal + minimumBillTopUp);
  const gst = round2(taxableSubtotal * tariff.gstRate);

  // K-Electric applies 1.5% electricity duty; Punjab DISCOs = 0 (unless admin-edited)
  const effectiveDutyRate =
    disco === 'K-Electric'
      ? tariff.keElectricityDutyRate ?? 0.015
      : tariff.electricityDutyRate;
  const dutyBase = round2(energy + fca + qta);
  const duty = round2(dutyBase * effectiveDutyRate);

  const preIncomeTaxTotal = round2(taxableSubtotal + gst + duty);
  const incomeTax =
    !isFiler && preIncomeTaxTotal >= tariff.incomeTaxThreshold
      ? round2(preIncomeTaxTotal * tariff.incomeTaxRate)
      : 0;

  const exactTotal = round2(preIncomeTaxTotal + incomeTax);
  const total = Math.round(exactTotal);
  const roundingAdjustment = round2(total - exactTotal);
  const effectiveRatePerUnit = units > 0 ? round2(total / units) : 0;

  const adjustmentWarnings =
    effectiveCategory === 'lifeline' ? [] : checkAdjustmentExpiry(billMonth, tariff);

  const perLine: BillLineItem[] = [
    {
      key: 'energy',
      label: 'Energy Charge (Bijli)',
      amount: energy,
      rule: energyRule,
      sroRef: isTouBilled ? tariff.touRates.sroRef : tariff.sourceLabel,
    },
    {
      key: 'fca',
      label: 'Fuel Cost Adjustment (FCA)',
      amount: fca,
      rule:
        effectiveCategory === 'lifeline'
          ? 'Lifeline consumers exempt from FCA'
          : units === 0
            ? '0 units — FCA Rs 0'
            : `${units} × Rs ${tariff.fca.ratePerUnit.toFixed(4)}/unit (${tariff.fca.label})`,
      sroRef: tariff.fca.sroRef,
    },
    {
      key: 'qta',
      label: 'Quarterly Tariff Adjustment (QTA)',
      amount: qta,
      rule:
        effectiveCategory === 'lifeline'
          ? 'Lifeline consumers exempt from QTA'
          : units === 0
            ? '0 units — QTA Rs 0'
            : `${units} × Rs ${tariff.qta.ratePerUnit.toFixed(4)}/unit (${tariff.qta.label})`,
      sroRef: tariff.qta.sroRef,
    },
    {
      key: 'debtSurcharge',
      label:
        disco === 'K-Electric'
          ? 'PHL (Debt Servicing Surcharge)'
          : 'Debt Servicing Surcharge (FC)',
      amount: debtSurcharge,
      rule:
        debtRate === 0
          ? `Exempt (${effectiveCategory})`
          : `${units} × Rs ${debtRate.toFixed(2)}/unit (${effectiveCategory})`,
      sroRef: tariff.debtSurcharge.sroRef,
    },
    {
      key: 'fixedCharge',
      label: 'Fixed Monthly Charge',
      amount: fixedCharge,
      rule: fixedRule,
      sroRef: isTouBilled ? tariff.touRates.sroRef : tariff.sourceLabel,
    },
  ];

  if (minimumBillApplied) {
    perLine.push({
      key: 'minimumBill',
      label: `Minimum Bill Top-up (${phase === 'three' ? 'Three-phase' : 'Single-phase'})`,
      amount: minimumBillTopUp,
      rule: `Minimum bill Rs ${minBillThreshold} applies when no fixed charge applies`,
      sroRef: tariff.sourceLabel,
    });
  }

  perLine.push({
    key: 'gst',
    label: `GST (${Math.round(tariff.gstRate * 100)}%)`,
    amount: gst,
    rule: `${Math.round(tariff.gstRate * 100)}% on taxable subtotal Rs ${taxableSubtotal.toFixed(2)}`,
    sroRef: 'Sales Tax Act (18% GST)',
  });

  perLine.push({
    key: 'duty',
    label: disco === 'K-Electric' ? 'Electricity Duty (KE 1.5%)' : 'Electricity Duty',
    amount: duty,
    rule:
      effectiveDutyRate === 0
        ? tariff.electricityDutyNote
        : `${(effectiveDutyRate * 100).toFixed(2)}% on energy + FCA + QTA (${disco})`,
    sroRef:
      disco === 'K-Electric'
        ? 'Sindh Electricity Duty (1.5% on KE domestic bills)'
        : 'Provincial Electricity Duty (Punjab exempt July 2025)',
  });

  if (incomeTax > 0) {
    perLine.push({
      key: 'incomeTax',
      label: 'Income Tax (Non-Filer s.235)',
      amount: incomeTax,
      rule: `${(tariff.incomeTaxRate * 100).toFixed(1)}% for non-filers when bill ≥ Rs ${tariff.incomeTaxThreshold.toLocaleString('en-PK')}`,
      sroRef: 'Income Tax Ordinance s.235',
    });
  }

  if (Math.abs(roundingAdjustment) > 0) {
    perLine.push({
      key: 'rounding',
      label: 'Rounding (Nearest Rupee)',
      amount: roundingAdjustment,
      rule: `Sum of unrounded charges Rs ${exactTotal.toFixed(2)} rounded to Rs ${total}`,
      sroRef: 'Standard DISCO rupee rounding',
    });
  }

  return {
    units,
    disco,
    billMonth,
    requestedCategory: input.category,
    effectiveCategory,
    eligibilityNote: gate.eligibilityNote,
    adjustmentWarnings,
    sanctionedLoadKw,
    phase,
    isFiler,
    tou,
    isTouBilled,
    touBlendedEstimate,
    peakUnits,
    offPeakUnits,
    mdiKw: effectiveMdiKw,
    slabLabel,
    slabRatePerUnit,
    energy,
    fca,
    qta,
    debtSurcharge,
    fixedCharge,
    minimumBillApplied,
    minimumBillTopUp,
    taxableSubtotal,
    gst,
    duty,
    incomeTax,
    roundingAdjustment,
    total,
    effectiveRatePerUnit,
    perLine,
    touExplainer: tou
      ? {
          peakRate: tariff.touRates.peak,
          offPeakRate: tariff.touRates.offPeak,
          sroRef: tariff.touRates.sroRef,
        }
      : undefined,
    tariffVersion: tariff.version,
    tariffSource: tariff.sourceLabel,
    tariffUpdatedAt: tariff.updatedAt,
  };
}

/**
 * Deterministic Late Payment Surcharge (LPS):
 * 5% if paid within 3 days after due date, 10% after 3 days, calculated on billed
 * electricity charges excluding taxes and duties (taxableSubtotal).
 */
export function latePaymentSurcharge(
  charges: Pick<BillBreakdown, 'taxableSubtotal'>,
  daysLate: number
): { rate: number; amount: number; totalAfterDueDate: (total: number) => number } {
  if (!Number.isFinite(daysLate) || daysLate <= 0) {
    return { rate: 0, amount: 0, totalAfterDueDate: (total) => total };
  }
  const rate = daysLate <= 3 ? 0.05 : 0.1;
  const amount = Math.round(charges.taxableSubtotal * rate);
  return {
    rate,
    amount,
    totalAfterDueDate: (total) => total + amount,
  };
}

/**
 * Returns units remaining until the next slab ceiling (or protected cliff).
 */
export function unitsLeftToSlab(
  units: number,
  category: ConsumerCategory = 'unprotected',
  tariff: TariffTable = DEFAULT_TARIFF_TABLE,
  sanctionedLoadKw = 1
): UnitsLeftInfo {
  const cleanUnits = sanitizeUnits(units);
  const info = slabFor(cleanUnits, category, tariff, sanctionedLoadKw);
  const { slab, effectiveCategory, tierIndex, slabsInCategory } = info;

  if (sanctionedLoadKw >= 5) {
    return {
      effectiveCategory,
      currentSlabLabel: 'ToU ≥5 kW (Flat Peak/Off-Peak)',
      currentRate: tariff.touRates.offPeak,
      nextSlabAt: null,
      unitsLeft: null,
      nextSlabRate: null,
      nextSlabLabel: null,
    };
  }

  if (slab.maxUnits === null) {
    return {
      effectiveCategory,
      currentSlabLabel: slab.label,
      currentRate: slab.ratePerUnit,
      nextSlabAt: null,
      unitsLeft: null,
      nextSlabRate: null,
      nextSlabLabel: null,
    };
  }

  const unitsLeft = Math.max(0, slab.maxUnits - cleanUnits);

  if (effectiveCategory === 'protected' && slab.maxUnits === 200) {
    const nextUnprot = tariff.unprotectedSlabs[2];
    return {
      effectiveCategory,
      currentSlabLabel: slab.label,
      currentRate: slab.ratePerUnit,
      nextSlabAt: 200,
      unitsLeft,
      nextSlabRate: nextUnprot.ratePerUnit,
      nextSlabLabel: nextUnprot.label,
    };
  }

  if (effectiveCategory === 'lifeline' && slab.maxUnits === 100) {
    const nextUnprot = tariff.unprotectedSlabs[1];
    return {
      effectiveCategory,
      currentSlabLabel: slab.label,
      currentRate: slab.ratePerUnit,
      nextSlabAt: 100,
      unitsLeft,
      nextSlabRate: nextUnprot.ratePerUnit,
      nextSlabLabel: nextUnprot.label,
    };
  }

  const nextSlab = slabsInCategory[tierIndex + 1] ?? null;
  return {
    effectiveCategory,
    currentSlabLabel: slab.label,
    currentRate: slab.ratePerUnit,
    nextSlabAt: slab.maxUnits,
    unitsLeft,
    nextSlabRate: nextSlab ? nextSlab.ratePerUnit : null,
    nextSlabLabel: nextSlab ? nextSlab.label : null,
  };
}

/**
 * Checks whether the consumer is near or has crossed a major tariff cliff
 * (200 protected cliff, and ALL slab boundaries: 100, 200, 300, 400, 500, 600, 700).
 */
export function cliffWarning(
  units: number,
  category: ConsumerCategory = 'unprotected',
  isProtectedEligible = category === 'protected',
  tariff: TariffTable = DEFAULT_TARIFF_TABLE,
  sanctionedLoadKw = 1
): CliffWarning | null {
  if (sanctionedLoadKw >= 5) return null;
  const cleanUnits = sanitizeUnits(units);

  // Protected cliff at 200 -> 201
  if (isProtectedEligible && cleanUnits >= 170 && cleanUnits <= 200) {
    const remaining = 200 - cleanUnits;
    const at200 = calculateBill(
      { units: 200, category: 'protected', sanctionedLoadKw, isFiler: true },
      tariff
    );
    const at201 = calculateBill(
      { units: 201, category: 'unprotected', sanctionedLoadKw, isFiler: true },
      tariff
    );
    const jumpRs = at201.total - at200.total;
    return {
      level: remaining <= 15 ? 'danger' : 'watch',
      thresholdUnits: 200,
      unitsRemaining: remaining,
      message:
        remaining === 0
          ? `You are right on the 200-unit protected limit. 1 extra unit breaks protected status for 6 months (+Rs ${jumpRs.toLocaleString('en-PK')}).`
          : `Only ${remaining} unit${remaining === 1 ? '' : 's'} left before crossing 200 units and losing protected status for 6 months (+Rs ${jumpRs.toLocaleString('en-PK')} jump at 201).`,
      projectedBillAtCurrent: at200.total,
      projectedBillAtNextUnit: at201.total,
      jumpRs,
    };
  }

  if (category === 'protected' && cleanUnits > 200) {
    const at200 = calculateBill(
      { units: 200, category: 'protected', sanctionedLoadKw, isFiler: true },
      tariff
    );
    const atCurrent = calculateBill(
      { units: cleanUnits, category: 'unprotected', sanctionedLoadKw, isFiler: true },
      tariff
    );
    return {
      level: 'crossed',
      thresholdUnits: 200,
      unitsRemaining: 0,
      message: `200-unit protected limit crossed (${cleanUnits} units). Protected status is lost for 6 consecutive months.`,
      projectedBillAtCurrent: atCurrent.total,
      projectedBillAtNextUnit: atCurrent.total,
      jumpRs: atCurrent.total - at200.total,
    };
  }

  // All slab boundaries: 100, 200, 300, 400, 500, 600, 700
  const milestones = [100, 200, 300, 400, 500, 600, 700];
  for (const milestone of milestones) {
    if (cleanUnits >= milestone - 25 && cleanUnits <= milestone) {
      const remaining = milestone - cleanUnits;
      const atLimit = calculateBill(
        { units: milestone, category: 'unprotected', sanctionedLoadKw, isFiler: true },
        tariff
      );
      const atNext = calculateBill(
        { units: milestone + 1, category: 'unprotected', sanctionedLoadKw, isFiler: true },
        tariff
      );
      const jumpRs = atNext.total - atLimit.total;
      return {
        level: remaining <= 15 ? 'danger' : 'watch',
        thresholdUnits: milestone,
        unitsRemaining: remaining,
        message:
          remaining === 0
            ? `At ${milestone}-unit slab ceiling. 1 more unit re-prices ALL units (+Rs ${jumpRs.toLocaleString('en-PK')}).`
            : `${remaining} unit${remaining === 1 ? '' : 's'} left before the ${milestone}-unit slab jump (+Rs ${jumpRs.toLocaleString('en-PK')} if crossed).`,
        projectedBillAtCurrent: atLimit.total,
        projectedBillAtNextUnit: atNext.total,
        jumpRs,
      };
    }
  }

  return null;
}
