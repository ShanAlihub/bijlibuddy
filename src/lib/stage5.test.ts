import { describe, expect, it } from 'vitest';
import { diagnoseBill } from './agents';
import { decodeBillShareToken, encodeBillShareToken } from './share';
import { createInitialStore, exportBillsJson, importBillsJson } from './store';
import { calculateBill } from './tariff';

describe('Stage 5 Detector deepening, Shareable #/r/ hash, Export/Import & DISCO', () => {
  it('detects printed vs computed mismatch, reading inversion, and 6-month outlier spike', () => {
    const store = createInitialStore();
    const base = store.admin.sampleBills[1]; // 320 units, Rs 16,549

    // 1. Printed total mismatch > Rs 5
    const mismatched = { ...base, printedTotal: base.total + 850 };
    const diagMismatch = diagnoseBill(mismatched, null, store.tariff, 'en');
    expect(diagMismatch.complaintWorthy).toBe(true);
    const mismatchCause = diagMismatch.causes.find((c) => c.id === 'printed-mismatch');
    expect(mismatchCause?.rupeeImpact).toBe(850);

    // 2. Present reading < previous reading
    const inverted = { ...base, prevReading: 15000, presentReading: 14800 };
    const diagInv = diagnoseBill(inverted, null, store.tariff, 'en');
    expect(diagInv.complaintWorthy).toBe(true);
    expect(diagInv.causes.some((c) => c.id === 'reading-inversion')).toBe(true);

    // 3. Outlier spike vs prior 6-month average
    const spikeUnits = 450;
    const spikeCharges = calculateBill(
      { units: spikeUnits, category: 'unprotected', sanctionedLoadKw: 1 },
      store.tariff
    );
    const spiked = {
      ...base,
      units: spikeUnits,
      charges: spikeCharges,
      total: spikeCharges.total,
      history6Months: [150, 160, 155, 165, 170, spikeUnits],
    };
    const diagSpike = diagnoseBill(spiked, null, store.tariff, 'en');
    expect(diagSpike.causes.some((c) => c.id === 'outlier-spike')).toBe(true);
  });

  it('encodes & decodes shareable #/r/ URL token and recomputes deterministically', () => {
    const store = createInitialStore();
    const sampleC = store.admin.sampleBills[2];

    const token = encodeBillShareToken(sampleC);
    expect(token.length).toBeGreaterThan(10);

    const decoded = decodeBillShareToken(token, store.tariff);
    expect(decoded).not.toBeNull();
    expect(decoded?.units).toBe(sampleC.units);
    expect(decoded?.total).toBe(sampleC.total);
    expect(decoded?.isEstimatedReading).toBe(true);
    expect(decoded?.disco).toBe('LESCO');

    expect(decodeBillShareToken('invalid-garbage', store.tariff)).toBeNull();
  });

  it('exports and imports bills JSON cleanly while recomputing charges', () => {
    const store = createInitialStore();
    const json = exportBillsJson(store);
    const emptyTarget = { ...store, bills: [] };

    const imported = importBillsJson(emptyTarget, json);
    expect(imported.ok).toBe(true);
    expect(imported.count).toBe(3);
    expect(imported.store.bills).toHaveLength(3);
    expect(imported.store.bills[0].total).toBe(store.bills[0].total);
  });
});
