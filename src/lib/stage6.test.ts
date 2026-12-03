import { describe, expect, it } from 'vitest';
import { diagnoseBill } from './agents';
import { fetchExplainNarration } from './explainClient';
import { buildReminderIcs } from './ics';
import { createInitialStore } from './store';

describe('Stage 6 model fallback safety & .ics calendar export', () => {
  it('never alters any engine rupee figure when /api/explain returns narration or is unconfigured', async () => {
    const store = createInitialStore();
    const bill = store.admin.sampleBills[1];
    const originalTotal = bill.charges.total;
    const diag = diagnoseBill(bill, null, store.tariff, 'ur');

    // Case A: unconfigured (/api/explain returns available: false)
    const fallbackRes = await fetchExplainNarration(
      bill,
      diag,
      'ur',
      'Deterministic fallback narration',
      async () =>
        new Response(JSON.stringify({ available: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
    );
    expect(fallbackRes.source).toBe('template');
    expect(fallbackRes.note).toContain('AI narration not configured');
    expect(fallbackRes.engineTotalRs).toBe(originalTotal);
    expect(bill.charges.total).toBe(originalTotal);

    // Case B: mocked live model response — engine total remains untouched
    const liveRes = await fetchExplainNarration(
      bill,
      diag,
      'ur',
      'Deterministic fallback narration',
      async () =>
        new Response(
          JSON.stringify({ available: true, narration: 'Aap ka bill 320 units par bana hai.' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
    );
    expect(liveRes.source).toBe('model');
    expect(liveRes.engineTotalRs).toBe(originalTotal);
    expect(bill.charges.total).toBe(originalTotal);
  });

  it('builds a valid RFC 5545 .ics calendar file with due-date and mid-month events', () => {
    const store = createInitialStore();
    const ics = buildReminderIcs(store.admin.sampleBills[0]);

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('Pay LESCO Electricity Bill');
    expect(ics).toContain('Mid-Month Meter Check');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261212');
  });
});
