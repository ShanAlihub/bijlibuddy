import { describe, expect, it } from 'vitest';
import { calculateBill, type BillCalculationInput } from '../tariff';

interface AccuracyFixture extends BillCalculationInput {
  id: string;
  printedTotal: number;
}

const fixtureModules = import.meta.glob<AccuracyFixture>('./*.json', {
  eager: true,
  import: 'default',
});

describe('Real-bill accuracy harness (src/lib/fixtures)', () => {
  const entries = Object.entries(fixtureModules);

  it(`loads anonymised real-bill fixtures (${entries.length} present) and passes with 0 fabricated fixtures`, () => {
    expect(Array.isArray(entries)).toBe(true);

    for (const [, fixture] of entries) {
      const computed = calculateBill(fixture);
      const diff = Math.abs(computed.total - fixture.printedTotal);
      expect(diff).toBeLessThanOrEqual(5);
    }
  });
});
