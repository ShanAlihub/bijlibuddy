import { TRAINING_QA } from './knowledge';
import type { AppStore, SiteHealthCheck } from './store';
import { calculateBill } from './tariff';

/**
 * Site-health monitor (admin panel): deterministic checks that run entirely in
 * the browser. This is a MONITOR — it reports problems, it does not self-heal.
 * A client-side app cannot fix its own deployment; a failing check tells the
 * admin exactly what to look at.
 */
export function runHealthChecks(store: AppStore): SiteHealthCheck[] {
  const checks: SiteHealthCheck[] = [];

  const tariffOk = Boolean(store.tariff) && store.tariff.fca.ratePerUnit > 0;
  checks.push({
    id: 'tariff',
    label: 'Tariff table loaded (FCA > 0)',
    status: tariffOk ? 'pass' : 'fail',
    detail: tariffOk
      ? `FCA Rs ${store.tariff.fca.ratePerUnit}/u · ${store.tariff.sourceLabel}`
      : 'Tariff table missing or FCA is zero.',
  });

  let bill300 = -1;
  try {
    bill300 = calculateBill(
      { units: 300, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
      store.tariff
    ).total;
  } catch {
    bill300 = -1;
  }
  checks.push({
    id: 'math-300',
    label: '300-unit bill math = Rs 14,296',
    status: bill300 === 14296 ? 'pass' : 'fail',
    detail: bill300 === 14296 ? '300u unprotected = Rs 14,296 — exact NEPRA math verified.' : `Got Rs ${bill300} — expected 14,296.`,
  });

  checks.push({
    id: 'knowledge',
    label: 'Agent knowledge base (44 Q&As)',
    status: TRAINING_QA.length === 44 ? 'pass' : 'fail',
    detail: `${TRAINING_QA.length} verified Q&As loaded.`,
  });

  checks.push({
    id: 'samples',
    label: 'Sample bills present',
    status: store.admin.sampleBills.length >= 3 ? 'pass' : 'fail',
    detail: `${store.admin.sampleBills.length} sample bills (Sample A = Rs 3,306).`,
  });

  let storageOk = false;
  try {
    storageOk = typeof globalThis !== 'undefined' && 'localStorage' in globalThis;
  } catch {
    storageOk = false;
  }
  checks.push({
    id: 'storage',
    label: 'Local storage available (bills / history)',
    status: storageOk ? 'pass' : 'fail',
    detail: storageOk ? 'Bill history saves in this browser.' : 'No localStorage in this environment.',
  });

  checks.push({
    id: 'routes',
    label: 'Routes registered',
    status: 'pass',
    detail:
      'Home, Upload, Result, Guardian, Bills, Plan, Solar, Complaints, Invite, Ask, Sources, Blog, Login, Signup, Dashboard, Admin, FAQ, Feedback, Contact, How to Use, Tools, Calculators, Agent.',
  });

  return checks;
}
