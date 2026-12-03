import { describe, expect, it } from 'vitest';
import { runAgentCrewParallel } from './agents';
import { PA_PACK } from './lang/pa';
import { PA_RO_PACK } from './lang/paRo';
import { computeSolarAnalysis, evaluateVendorQuote } from './solar';
import { createInitialStore, redeemReferralCode, updateTariffInStore } from './store';
import { calculateBill, cliffWarning, unitsLeftToSlab } from './tariff';

describe('Stage 3 Guardian, Solar, Admin Live Tariff, Punjabi & Referral Loop', () => {
  it('computes mid-month guardian units-left & cliff jump accurately', () => {
    const prevReading = 14000;
    const todayReading = 14186;
    const unitsSoFar = todayReading - prevReading; // 186

    const left = unitsLeftToSlab(unitsSoFar, 'protected');
    expect(left.unitsLeft).toBe(14);
    expect(left.nextSlabAt).toBe(200);

    const warn = cliffWarning(unitsSoFar, 'protected', true);
    expect(warn?.level).toBe('danger');
    expect(warn?.unitsRemaining).toBe(14);
    expect(warn?.jumpRs).toBe(5798);
  });

  it('computes 2026 net-billing solar sizing, grid vs hybrid payback, and vendor quote check', () => {
    const store = createInitialStore();
    const bill320 = store.admin.sampleBills[1]; // 320 units

    const solar = computeSolarAnalysis(bill320.units, bill320, store.tariff);
    expect(solar.recommendedKw).toBe(3); // ceil(320 / 135) = 3 kW
    expect(solar.exportRateRs).toBe(8.13);
    expect(solar.importRangeLabel).toBe('Rs 37–55/unit');
    expect(solar.hybridMonthlySavingRs).toBeGreaterThanOrEqual(solar.gridTiedMonthlySavingRs);

    // 5 kW at Rs 7.5 lakh = Rs 150,000/kW -> within typical range
    const within = evaluateVendorQuote(750000, 5, 0);
    expect(within.perKwPriceRs).toBe(150000);
    expect(within.verdict).toBe('within-range');

    // 5 kW at Rs 11 lakh = Rs 220,000/kW -> above range
    const high = evaluateVendorQuote(1100000, 5, 0);
    expect(high.verdict).toBe('above-range');
  });

  it('updates live 300-unit calculation and sample bills immediately on admin tariff edit', () => {
    const store = createInitialStore();
    const before300 = calculateBill(
      { units: 300, category: 'unprotected', sanctionedLoadKw: 1 },
      store.tariff
    ).total;

    const editedTariff = {
      ...store.tariff,
      fca: { ...store.tariff.fca, ratePerUnit: 0 },
    };
    const updatedStore = updateTariffInStore(store, editedTariff);

    const after300 = calculateBill(
      { units: 300, category: 'unprotected', sanctionedLoadKw: 1 },
      updatedStore.tariff
    ).total;

    expect(after300).toBeLessThan(before300);
    expect(updatedStore.admin.sampleBills[1].total).toBeLessThan(store.admin.sampleBills[1].total);
  });

  it('validates and unlocks Pro plan on valid friend referral code', () => {
    const store = createInitialStore();
    expect(store.users.proUnlocked).toBe(false);

    // Rejects own referral code
    const ownAttempt = redeemReferralCode(store, store.users.referralCode || 'BB-PK-200');
    expect(ownAttempt.ok).toBe(false);
    expect(ownAttempt.store.users.proUnlocked).toBe(false);

    // Accepts friend's referral code and unlocks Pro
    const valid = redeemReferralCode(store, 'BB-FRIEND-09');
    expect(valid.ok).toBe(true);
    expect(valid.store.users.proUnlocked).toBe(true);
    expect(valid.store.users.referrals).toContain('BB-FRIEND-09');

    // Rejects duplicate code
    const dup = redeemReferralCode(valid.store, 'bb-friend-09');
    expect(dup.ok).toBe(false);
  });

  it('provides Punjabi (Shahmukhi & Roman) packs and agent answers', async () => {
    expect(PA_PACK.dir).toBe('rtl');
    expect(PA_PACK.label).toBe('پنجابی');
    expect(PA_RO_PACK.dir).toBe('ltr');
    expect(PA_RO_PACK.label).toBe('Punjabi (Roman)');

    const store = createInitialStore();
    const billA = store.admin.sampleBills[0];
    const paCrew = await runAgentCrewParallel(billA, null, store.tariff, 'pa');
    expect(paCrew.detective.headline).toContain('غلطی نہیں');
    expect(paCrew.reminder.summary).toContain(billA.dueDate);
  });
});
