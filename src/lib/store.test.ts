import { describe, expect, it } from 'vitest';
import { createInitialStore, updateTariffInStore } from './store';

describe('BijliBuddy localStorage store & seed data', () => {
  it('seeds 3 sample bills computed deterministically and labelled source="sample"', () => {
    const store = createInitialStore();
    expect(store.admin.sampleBills).toHaveLength(3);
    expect(store.bills).toHaveLength(3);

    const [billA, billB, billC] = store.admin.sampleBills;

    expect(billA.source).toBe('sample');
    expect(billA.units).toBe(150);
    expect(billA.category).toBe('protected');
    expect(billA.total).toBe(billA.charges.total);

    expect(billB.source).toBe('sample');
    expect(billB.units).toBe(320);
    expect(billB.category).toBe('unprotected');
    expect(billB.total).toBe(billB.charges.total);

    expect(billC.source).toBe('sample');
    expect(billC.units).toBe(650);
    expect(billC.isEstimatedReading).toBe(true);
    expect(billC.total).toBe(billC.charges.total);

    // Admin password is never stored plaintext in code
    expect(store.admin.passwordHash).toBeNull();
  });

  it('recomputes sample bills immediately when admin edits the tariff table', () => {
    const store = createInitialStore();
    const originalTotal = store.admin.sampleBills[1].total;

    const updated = updateTariffInStore(store, {
      ...store.tariff,
      fca: { ...store.tariff.fca, ratePerUnit: 0 },
    });

    expect(updated.admin.sampleBills[1].total).toBeLessThan(originalTotal);
    expect(updated.bills[1].total).toBe(updated.admin.sampleBills[1].total);
  });
});
