import { describe, expect, it } from 'vitest';
import { diagnoseBill, runAgentCrewParallel } from './agents';
import { routeComplaintFromReference } from './complaints';
import { searchKnowledgeBase, TRAINING_QA, WAPDA_SCENARIOS } from './knowledge';
import { parseOcrText } from './ocr';
import { createInitialStore } from './store';
import { unitsLeftToSlab } from './tariff';

describe('Stage 2 deterministic agents, routing & knowledge base', () => {
  it('diagnoses estimated reading, >30-day cycle, lost protected status, and clean bills accurately', async () => {
    const store = createInitialStore();
    const [sampleA, sampleB, sampleC] = store.admin.sampleBills;

    // Sample A (150 protected, 30 days, no errors) -> clean
    const diagA = diagnoseBill(sampleA, null, store.tariff, 'en');
    expect(diagA.hasProblem).toBe(false);
    expect(diagA.complaintWorthy).toBe(false);

    // Sample B (320 unprotected) vs Sample A (150 protected) -> slab jump detected
    const diagB = diagnoseBill(sampleB, sampleA, store.tariff, 'en');
    expect(diagB.hasProblem).toBe(true);
    expect(diagB.causes.some((c) => c.id === 'slab-jump')).toBe(true);

    // Sample C (650 units, estimated + 35 days) -> complaintWorthy = true
    const diagC = diagnoseBill(sampleC, sampleB, store.tariff, 'en');
    expect(diagC.complaintWorthy).toBe(true);
    expect(diagC.causes.some((c) => c.id === 'estimated-reading')).toBe(true);
    expect(diagC.causes.some((c) => c.id === 'over-30-days')).toBe(true);

    // Parallel crew run produces all 6 outputs
    const crew = await runAgentCrewParallel(sampleC, sampleB, store.tariff, 'ro');
    expect(crew.reader.summary).toContain('650');
    expect(crew.explainer.lineExplanations.length).toBeGreaterThan(0);
    expect(crew.detective.complaintWorthy).toBe(true);
    expect(crew.planner.appliances.length).toBe(5);
    expect(crew.solar.recommendedKw).toBeGreaterThan(0);
    expect(crew.reminder.dueDate).toBe(sampleC.dueDate);
  });

  it('computes slab meter distance accurately for protected & unprotected tiers', () => {
    const prot186 = unitsLeftToSlab(186, 'protected');
    expect(prot186.unitsLeft).toBe(14);
    expect(prot186.nextSlabAt).toBe(200);

    const unprot290 = unitsLeftToSlab(290, 'unprotected');
    expect(unprot290.unitsLeft).toBe(10);
    expect(unprot290.nextSlabAt).toBe(300);
    expect(unprot290.nextSlabRate).toBe(36.46);
  });

  it('auto-selects complaint routing & subdivision from 14-digit reference number', () => {
    const routed14 = routeComplaintFromReference('14112345678903', 'LESCO');
    expect(routed14.primaryChannel).toBe('CCMS');
    expect(routed14.subdivisionCode).toBe('LESCO Sub-Div #11234');
    expect(routed14.evidenceChecklist.length).toBe(4);
    expect(routed14.escalationLadder.length).toBe(4);

    const routedEmpty = routeComplaintFromReference('', 'LESCO');
    expect(routedEmpty.primaryChannel).toBe('118');
  });

  it('parses OCR text deterministically for reference number, units, readings, and E flag', () => {
    const parsed = parseOcrText(
      'LESCO BILL Ref: 14112345678903 Previous Reading: 12400 Present Reading: 12580 Units: 180 Load: 2 kW ESTIMATED',
      88
    );
    expect(parsed.referenceNumber).toBe('14112345678903');
    expect(parsed.prevReading).toBe(12400);
    expect(parsed.presentReading).toBe(12580);
    expect(parsed.units).toBe(180);
    expect(parsed.sanctionedLoadKw).toBe(2);
    expect(parsed.isEstimatedReading).toBe(true);
  });

  it('loads all 44 Q&As + 6 WAPDA scenarios and handles matches & unknown queries honestly', () => {
    expect(TRAINING_QA).toHaveLength(44);
    expect(WAPDA_SCENARIOS).toHaveLength(6);

    const match301 = searchKnowledgeBase('301 units ka bill 300 se 1313 zyada kyun');
    expect(match301.matched).toBe(true);
    expect(match301.topMatch?.id).toBe('Q2');

    const matchPtv = searchKnowledgeBase('PTV fee aur electricity duty lagti hai?');
    expect(matchPtv.matched).toBe(true);
    expect(matchPtv.topMatch?.id).toBe('Q34');

    const unknown = searchKnowledgeBase('xyzzy quantum banana recipe');
    expect(unknown.matched).toBe(false);
    expect(unknown.fallbackMessage).toContain('118 par poochhein');
  });
});
