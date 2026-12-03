import { describe, expect, it } from 'vitest';
import {
  calculateBill,
  cliffWarning,
  isProtected,
  latePaymentSurcharge,
  protectedStatusDetail,
  slabFor,
  unitsLeftToSlab,
} from './tariff';
import { DEFAULT_TARIFF_TABLE, type TariffTable } from './tariffTable';

describe('NEPRA S.R.O. 279(I)/2026 deterministic tariff engine', () => {
  it('computes 300 vs 301 unprotected slab cliff (all units re-priced)', () => {
    const b300 = calculateBill({
      units: 300,
      category: 'unprotected',
      sanctionedLoadKw: 1,
      isFiler: true,
      phase: 'single',
    });
    const b301 = calculateBill({
      units: 301,
      category: 'unprotected',
      sanctionedLoadKw: 1,
      isFiler: true,
      phase: 'single',
    });

    // 300 * 33.10 = 9930; 301 * 36.46 = 10974.46
    expect(b300.energy).toBe(9930);
    expect(b301.energy).toBe(10974.46);
    expect(b300.slabRatePerUnit).toBe(33.10);
    expect(b301.slabRatePerUnit).toBe(36.46);

    // Nov 2026 FCA (2.3673), QTA (0.5194), Debt (3.23), Fixed (350 -> 400), GST 18%, Duty 0
    expect(b300.fca).toBe(710.19);
    expect(b300.qta).toBe(155.82);
    expect(b300.debtSurcharge).toBe(969);
    expect(b300.fixedCharge).toBe(350);
    expect(b300.duty).toBe(0);
    expect(b300.total).toBe(14296);

    expect(b301.fixedCharge).toBe(400);
    expect(b301.duty).toBe(0);
    expect(b301.total).toBe(15594);

    // 1 extra unit causes a Rs 1,298 jump at 1 kW under Nov 2026 rates
    expect(b301.total - b300.total).toBe(1298);
  });

  it('reproduces 200 protected vs 201 unprotected cliff accurately', () => {
    const b200 = calculateBill({
      units: 200,
      category: 'protected',
      sanctionedLoadKw: 1,
      isFiler: true,
      phase: 'single',
    });
    const b201 = calculateBill({
      units: 201,
      category: 'protected', // crossing 200 automatically moves into unprotected
      sanctionedLoadKw: 1,
      isFiler: true,
      phase: 'single',
    });

    // Protected 200 units: telescopic 100*10.54 + 100*13.01 = 2355
    expect(b200.effectiveCategory).toBe('protected');
    expect(b200.energy).toBe(2355);
    expect(b200.debtSurcharge).toBe(86);
    expect(b200.fixedCharge).toBe(300);
    expect(b200.total).toBe(3916);

    // 201 units forces unprotected 201-300 slab (all units @ 33.10)
    expect(b201.effectiveCategory).toBe('unprotected');
    expect(b201.energy).toBe(6653.1);
    expect(b201.debtSurcharge).toBe(649.23);
    expect(b201.fixedCharge).toBe(350);
    expect(b201.total).toBe(9714);

    // Massive 1-unit cliff (> Rs 5,000 jump)
    expect(b201.total - b200.total).toBe(5798);
  });

  it('handles 0 units: energy/FCA/QTA zero, fixed charge still applies', () => {
    const protZero = calculateBill({
      units: 0,
      category: 'protected',
      sanctionedLoadKw: 2,
      isFiler: true,
      phase: 'single',
    });

    expect(protZero.energy).toBe(0);
    expect(protZero.fca).toBe(0);
    expect(protZero.qta).toBe(0);
    expect(protZero.debtSurcharge).toBe(0);
    expect(protZero.fixedCharge).toBe(400); // 2 kW * Rs 200/kW
    expect(protZero.gst).toBe(72); // 18% of 400
    expect(protZero.total).toBe(472);

    const unprotZero = calculateBill({
      units: 0,
      category: 'unprotected',
      sanctionedLoadKw: 1,
      isFiler: true,
      phase: 'single',
    });

    expect(unprotZero.energy).toBe(0);
    expect(unprotZero.fca).toBe(0);
    expect(unprotZero.qta).toBe(0);
    expect(unprotZero.fixedCharge).toBe(275);
    expect(unprotZero.total).toBe(325); // 275 * 1.18 = 324.5 -> 325
  });

  it('handles Lifeline 50 units (Rs 233), 100 units (Rs 913), and 0-unit minimum bill (Rs 89) with zero FCA/QTA', () => {
    const life50 = calculateBill({
      units: 50,
      category: 'lifeline',
      sanctionedLoadKw: 1,
      isFiler: true,
      phase: 'single',
    });
    expect(life50.effectiveCategory).toBe('lifeline');
    expect(life50.energy).toBe(197.5); // 50 * 3.95
    expect(life50.fca).toBe(0);
    expect(life50.qta).toBe(0);
    expect(life50.fixedCharge).toBe(0);
    expect(life50.debtSurcharge).toBe(0);
    expect(life50.minimumBillApplied).toBe(false);
    expect(life50.total).toBe(233); // 197.50 + 18% GST (35.55) = 233.05 -> 233

    const life100 = calculateBill({
      units: 100,
      category: 'lifeline',
      sanctionedLoadKw: 1,
      isFiler: true,
      phase: 'single',
    });
    expect(life100.effectiveCategory).toBe('lifeline');
    expect(life100.energy).toBe(774); // 100 * 7.74
    expect(life100.fca).toBe(0);
    expect(life100.qta).toBe(0);
    expect(life100.fixedCharge).toBe(0);
    expect(life100.debtSurcharge).toBe(0);
    expect(life100.total).toBe(913); // 774 + 18% GST (139.32) = 913.32 -> 913

    const lifeZeroSingle = calculateBill({
      units: 0,
      category: 'lifeline',
      phase: 'single',
    });
    expect(lifeZeroSingle.fixedCharge).toBe(0);
    expect(lifeZeroSingle.minimumBillApplied).toBe(true);
    expect(lifeZeroSingle.minimumBillTopUp).toBe(75);
    expect(lifeZeroSingle.total).toBe(89); // 75 * 1.18 = 88.5 -> 89

    // 3-phase cannot be lifeline -> demoted to protected; whereas 0 kW / no fixed charge 3-phase gets Rs 150 min bill
    const threePhaseLifelineDemoted = calculateBill({
      units: 0,
      category: 'lifeline',
      phase: 'three',
    });
    expect(threePhaseLifelineDemoted.effectiveCategory).toBe('protected');

    const noFixedThreePhase = calculateBill({
      units: 0,
      category: 'unprotected',
      sanctionedLoadKw: 0,
      phase: 'three',
    });
    expect(noFixedThreePhase.minimumBillApplied).toBe(true);
    expect(noFixedThreePhase.minimumBillTopUp).toBe(150);
    expect(noFixedThreePhase.total).toBe(177);
  });

  it('has duty = 0 and never includes a PTV fee line in any breakdown', () => {
    const samples = [
      calculateBill({ units: 0, category: 'protected' }),
      calculateBill({ units: 50, category: 'lifeline' }),
      calculateBill({ units: 150, category: 'protected', sanctionedLoadKw: 2 }),
      calculateBill({ units: 300, category: 'unprotected', sanctionedLoadKw: 1 }),
      calculateBill({ units: 750, category: 'unprotected', sanctionedLoadKw: 3, isFiler: false }),
    ];

    for (const breakdown of samples) {
      expect(breakdown.duty).toBe(0);
      const keys = breakdown.perLine.map((line) => line.key as string);
      const labels = breakdown.perLine.map((line) => line.label.toLowerCase());
      expect(keys).not.toContain('ptv');
      expect(labels.some((l) => l.includes('ptv'))).toBe(false);
    }
  });

  it('applies 7.5% income tax ONLY for non-filers when pre-tax total >= Rs 25,000', () => {
    const highUnits = 550; // > Rs 25,000
    const filer = calculateBill({
      units: highUnits,
      category: 'unprotected',
      sanctionedLoadKw: 2,
      isFiler: true,
    });
    const nonFiler = calculateBill({
      units: highUnits,
      category: 'unprotected',
      sanctionedLoadKw: 2,
      isFiler: false,
    });
    const belowThresholdNonFiler = calculateBill({
      units: 300,
      category: 'unprotected',
      sanctionedLoadKw: 1,
      isFiler: false,
    });

    expect(filer.incomeTax).toBe(0);
    expect(nonFiler.incomeTax).toBeGreaterThan(0);
    expect(belowThresholdNonFiler.total).toBeLessThan(25000);
    expect(belowThresholdNonFiler.incomeTax).toBe(0);
  });

  it('enforces 6-month consecutive <= 200 rule for protected status (not average)', () => {
    // Average is 150, but one month is 201 -> NOT protected
    expect(isProtected([100, 120, 140, 201, 140, 150])).toBe(false);

    // One month of 201 at the start of the window breaks protection
    expect(isProtected([201, 180, 190, 195, 200, 185])).toBe(false);

    // Fewer than 6 months cannot prove protected eligibility
    expect(isProtected([150, 160, 170, 180, 190])).toBe(false);

    // 6 consecutive months <= 200 restores protected status
    expect(isProtected([200, 195, 180, 200, 199, 150])).toBe(true);

    // Older >200 month falls out once 6 consecutive <=200 months follow
    expect(isProtected([250, 180, 190, 200, 170, 160, 195])).toBe(true);

    const detail = protectedStatusDetail([180, 201, 150, 160, 170, 180]);
    expect(detail.isProtected).toBe(false);
    expect(detail.consecutiveMonthsUnderLimit).toBe(4);
    expect(detail.monthsNeededToRestore).toBe(2);
  });

  it('computes slabFor, unitsLeftToSlab, cliffWarning, and ToU explainer accurately', () => {
    const slab = slabFor(320, 'unprotected');
    expect(slab.slab.ratePerUnit).toBe(36.46);
    expect(slab.slab.fixedChargePerKw).toBe(400);

    const leftProt = unitsLeftToSlab(186, 'protected');
    expect(leftProt.unitsLeft).toBe(14);
    expect(leftProt.nextSlabAt).toBe(200);
    expect(leftProt.nextSlabRate).toBe(33.10);

    const warning = cliffWarning(186, 'protected', true);
    expect(warning).not.toBeNull();
    expect(warning?.level).toBe('danger');
    expect(warning?.unitsRemaining).toBe(14);
    expect(warning?.jumpRs).toBe(5798);

    const touBill = calculateBill({
      units: 450,
      category: 'unprotected',
      sanctionedLoadKw: 5,
      tou: true,
    });
    expect(touBill.isTouBilled).toBe(true);
    expect(touBill.touBlendedEstimate).toBe(true);
    expect(touBill.touExplainer?.peakRate).toBe(46.85);
    expect(touBill.touExplainer?.offPeakRate).toBe(34.53);
  });

  it('bills >= 5 kW under ToU rules, forces unprotected, and computes rounding reconciliation line', () => {
    // Hand-computed 6 kW ToU example: 400 peak + 200 off-peak, MDI 4 kW
    const tou6kw = calculateBill({
      units: 600,
      category: 'protected', // must be forced to unprotected/ToU at >= 5 kW
      sanctionedLoadKw: 6,
      peakUnits: 400,
      offPeakUnits: 200,
      mdiKw: 4,
      isFiler: true,
      phase: 'three',
    });

    expect(tou6kw.effectiveCategory).toBe('unprotected');
    expect(tou6kw.isTouBilled).toBe(true);
    expect(tou6kw.touBlendedEstimate).toBe(false);
    // energy = 400 * 46.85 + 200 * 34.53 = 18740 + 6906 = 25646
    expect(tou6kw.energy).toBe(25646);
    // fixed = 675 * max(0.5*6 = 3, 4) = 675 * 4 = 2700
    expect(tou6kw.fixedCharge).toBe(2700);
    expect(tou6kw.debtSurcharge).toBe(1938); // 600 * 3.23

    // Verify perLine components including rounding line sum exactly to displayed total
    const sumLines = tou6kw.perLine.reduce((acc, l) => acc + l.amount, 0);
    expect(Math.abs(sumLines - tou6kw.total)).toBeLessThan(0.01);

    // 6 kW with 150 units must NOT receive protected rates
    const lowUnitsHighLoad = calculateBill({
      units: 150,
      category: 'protected',
      sanctionedLoadKw: 6,
    });
    expect(lowUnitsHighLoad.effectiveCategory).toBe('unprotected');
    expect(lowUnitsHighLoad.isTouBilled).toBe(true);
    expect(lowUnitsHighLoad.touBlendedEstimate).toBe(true);

    // 300-unit rounding line reconciles 14,295.71 -> 14,296
    const b300 = calculateBill({ units: 300, category: 'unprotected', sanctionedLoadKw: 1 });
    const sum300 = b300.perLine.reduce((acc, l) => acc + l.amount, 0);
    expect(Math.abs(sum300 - b300.total)).toBeLessThan(0.01);
  });

  it('enforces eligibility gates: 90u three-phase 2 kW demotes from lifeline to protected (Rs 1,944)', () => {
    const res = calculateBill({
      units: 90,
      category: 'lifeline',
      phase: 'three',
      sanctionedLoadKw: 2,
      isFiler: true,
    });
    expect(res.effectiveCategory).toBe('protected');
    expect(res.eligibilityNote).toContain('cannot be lifeline');
    // 90*10.54 (948.60) + FCA 213.06 + QTA 46.75 + debt 38.70 + fixed 400 = 1647.11 + GST 296.48 = 1943.59 -> 1944
    expect(res.total).toBe(1944);
  });

  it('defaults isFiler to FALSE, applies KE 1.5% duty + PHL label, warns on expired FCA/QTA, and computes LPS', () => {
    // 1. isFiler defaults to false -> 550 units gets 7.5% income tax automatically
    const defaultFilerBill = calculateBill({
      units: 550,
      category: 'unprotected',
      sanctionedLoadKw: 2,
    });
    expect(defaultFilerBill.isFiler).toBe(false);
    expect(defaultFilerBill.incomeTax).toBeGreaterThan(0);

    // 2. K-Electric 300-unit bill has 1.5% electricity duty on (energy + FCA + QTA) and PHL label
    const ke300 = calculateBill({
      units: 300,
      category: 'unprotected',
      sanctionedLoadKw: 1,
      disco: 'K-Electric',
      isFiler: true,
    });
    const expectedKeDuty = Math.round((ke300.energy + ke300.fca + ke300.qta) * 0.015 * 100) / 100;
    expect(ke300.duty).toBe(expectedKeDuty);
    expect(ke300.perLine.some((l) => l.label.includes('PHL'))).toBe(true);

    // 3. Expired FCA/QTA warning when billMonth > 2026-11 (without dropping values)
    const decBill = calculateBill({
      units: 300,
      category: 'unprotected',
      billMonth: '2026-12',
    });
    expect(decBill.adjustmentWarnings.length).toBe(2);
    expect(decBill.fca).toBe(710.19);

    // 4. Late Payment Surcharge: 5% <= 3 days, 10% > 3 days on taxableSubtotal
    const lps2 = latePaymentSurcharge(ke300, 2);
    expect(lps2.rate).toBe(0.05);
    expect(lps2.amount).toBe(Math.round(ke300.taxableSubtotal * 0.05));
    const lps5 = latePaymentSurcharge(ke300, 5);
    expect(lps5.rate).toBe(0.1);
    expect(lps5.amount).toBe(Math.round(ke300.taxableSubtotal * 0.1));

    // 5. All slab cliffs (e.g. 90 -> 100, 490 -> 500, 690 -> 700)
    expect(cliffWarning(90, 'unprotected', false)?.thresholdUnits).toBe(100);
    expect(cliffWarning(490, 'unprotected', false)?.thresholdUnits).toBe(500);
    expect(cliffWarning(690, 'unprotected', false)?.thresholdUnits).toBe(700);
  });

  it('respects admin-edited tariff tables immediately without code changes', () => {
    const customTariff: TariffTable = {
      ...DEFAULT_TARIFF_TABLE,
      fca: { ...DEFAULT_TARIFF_TABLE.fca, ratePerUnit: 0 },
      electricityDutyRate: 0.015,
    };

    const base = calculateBill({ units: 300, category: 'unprotected', sanctionedLoadKw: 1 });
    const edited = calculateBill(
      { units: 300, category: 'unprotected', sanctionedLoadKw: 1 },
      customTariff
    );

    expect(edited.fca).toBe(0);
    expect(edited.duty).toBeGreaterThan(0);
    expect(edited.total).not.toBe(base.total);
  });
});
