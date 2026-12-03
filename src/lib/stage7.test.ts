import { describe, expect, it } from 'vitest';
import { AGENT_AUTO_PROMPT, getAgentReply, parseUnits } from './agent';
import { runHealthChecks } from './health';
import { TRAINING_QA } from './knowledge';
import { applySeoConfig } from './seo';
import {
  ADMIN_PASSWORD_HASH,
  createInitialStore,
  loadStore,
  patchAdmin,
  submitPublicFeedback,
} from './store';
import { calculateBill } from './tariff';
import { getInstalls, getVisits, recordInstall, recordVisitOnce } from './visits';

describe('v2 — pre-seeded admin login', () => {
  it('ships the admin account with the SHA-256 hash only (no plaintext anywhere)', () => {
    const store = createInitialStore();
    expect(store.admin.passwordHash).toBe(ADMIN_PASSWORD_HASH);
    expect(ADMIN_PASSWORD_HASH).toMatch(/^[0-9a-f]{64}$/);
    // Only the hash is stored; the only password-bearing fields are the hash itself
    const hashFields = JSON.stringify(store).match(/"passwordHash":"[0-9a-f]{64}"/g) ?? [];
    expect(hashFields.length).toBe(2); // admin state + seeded admin account
    expect(store.admin.passwordHash).toBe(store.accounts?.[0].passwordHash);
  });

  it('seeds the v2 admin sections with safe defaults (plans/ads off)', () => {
    const store = createInitialStore();
    expect(store.admin.plansEnabled).toBe(false);
    expect(store.admin.ads.enabled).toBe(false);
    expect(store.admin.plans.length).toBeGreaterThanOrEqual(3);
    expect(store.admin.payments.map((p) => p.name)).toEqual(
      expect.arrayContaining(['JazzCash', 'Easypaisa', 'Bank Transfer', 'PayPal (International)'])
    );
    expect(store.admin.aiModels.some((m) => m.freeTier && m.enabled)).toBe(true);
    expect(store.admin.seo.googleAnalyticsId).toBe('');
    expect(store.siteStats).toEqual({ visits: 0, installs: 0, launchedAt: '2026-12-03' });
  });

  it('migrates an old stored store (null admin hash) to the seeded hash', () => {
    const backing = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => backing.get(k) ?? null,
      setItem: (k: string, v: string) => {
        backing.set(k, v);
      },
      removeItem: (k: string) => {
        backing.delete(k);
      },
    };
    const g = globalThis as unknown as Record<string, unknown>;
    const prev = g.localStorage;
    g.localStorage = fakeStorage;
    try {
      const old = createInitialStore();
      const legacy = {
        ...old,
        admin: { ...old.admin, passwordHash: null },
        accounts: [],
        siteStats: undefined,
      };
      backing.set('bijlibuddy_store_v1', JSON.stringify(legacy));
      const migrated = loadStore();
      expect(migrated.admin.passwordHash).toBe(ADMIN_PASSWORD_HASH);
      expect(migrated.siteStats.visits).toBe(0);
      expect(migrated.accounts?.some((a) => a.role === 'admin')).toBe(true);
      const patched = patchAdmin({ plansEnabled: true });
      expect(patched.admin.plansEnabled).toBe(true);
      expect(JSON.parse(backing.get('bijlibuddy_store_v1')!).admin.plansEnabled).toBe(true);
    } finally {
      if (prev === undefined) delete g.localStorage;
      else g.localStorage = prev;
    }
  });
});

describe('v2 — exact calculator totals (1 kW, filer, single-phase)', () => {
  it('keeps the verified figures exact', () => {
    const store = createInitialStore();
    const t = store.tariff;
    const base = { sanctionedLoadKw: 1, isFiler: true, phase: 'single' as const };
    expect(store.admin.sampleBills[0].total).toBe(3306); // Sample A, 150u protected
    expect(calculateBill({ units: 300, category: 'unprotected', ...base }, t).total).toBe(14296);
    expect(calculateBill({ units: 301, category: 'unprotected', ...base }, t).total).toBe(15594);
    expect(calculateBill({ units: 200, category: 'protected', ...base }, t).total).toBe(3916);
    expect(calculateBill({ units: 201, category: 'unprotected', ...base }, t).total).toBe(9714);
    expect(15594 - 14296).toBe(1298);
    expect(9714 - 3916).toBe(5798);
  });
});

describe('v2 — smart agent replies', () => {
  it('greets, answers how-to-use, and estimates units with exact math', () => {
    const store = createInitialStore();
    expect(getAgentReply('Assalam-o-Alaikum', store).text).toContain('Welcome to BijliBuddy');
    expect(getAgentReply('Website kaise use karoon?', store).text).toContain('Check My Bill');
    const expected250 = calculateBill(
      { units: 250, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
      store.tariff
    ).total;
    const reply = getAgentReply('Mera bill 250 units ka kitna hoga?', store);
    expect(reply.text).toContain(`Rs ${expected250.toLocaleString('en-PK')}`);
    expect(reply.source).toContain('S.R.O. 279(I)/2026');
  });

  it('answers from the verified knowledge base, never inventing figures', () => {
    const store = createInitialStore();
    const reply = getAgentReply('301 units ka bill 300 se zyada kyun?', store);
    expect(reply.text).toContain('Rs 1,313');
    expect(reply.source).toContain('Q2');
    const unknown = getAgentReply('zxqv wobble flibberty', store);
    expect(unknown.text).toContain('jawab mere paas nahi');
  });

  it('parses units from free text', () => {
    expect(parseUnits('Mera bill 250 units ka kitna hoga?')).toBe(250);
    expect(parseUnits('320 unit')).toBe(320);
    expect(parseUnits('koi number nahi')).toBeNull();
  });

  it('keeps the auto-prompt greeting', () => {
    expect(AGENT_AUTO_PROMPT).toContain('Aap ki kya problem hai');
    expect(TRAINING_QA).toHaveLength(44);
  });
});

describe('v2 — site health monitor', () => {
  it('passes tariff, math, knowledge and sample checks on a fresh store', () => {
    const checks = runHealthChecks(createInitialStore());
    const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
    expect(byId['tariff'].status).toBe('pass');
    expect(byId['math-300'].status).toBe('pass');
    expect(byId['math-300'].detail).toContain('Rs 14,296');
    expect(byId['knowledge'].status).toBe('pass');
    expect(byId['samples'].status).toBe('pass');
    expect(byId['routes'].status).toBe('pass');
  });
});

describe('v2 — honest counters and SEO (node env: no browser storage)', () => {
  it('visit/install counters start at 0 and never invent a number', () => {
    expect(getVisits()).toBe(0);
    expect(getInstalls()).toBe(0);
    expect(recordVisitOnce()).toBe(0);
    expect(recordInstall()).toBe(0);
  });

  it('SEO applier no-ops safely without a document', () => {
    expect(() =>
      applySeoConfig({
        googleSearchConsole: 'abc123',
        googleAnalyticsId: 'G-TEST123',
        googleTagManagerId: 'GTM-TEST',
        bingVerification: 'xyz',
        robotsAllowed: true,
      })
    ).not.toThrow();
  });
});

describe('v2 — public feedback lands in the admin inbox', () => {
  it('rejects empty messages and saves real ones', () => {
    expect(submitPublicFeedback({ category: 'Bug', message: 'hi' }).ok).toBe(false);
    const res = submitPublicFeedback({
      name: 'Test User',
      category: 'Feature request',
      message: 'Please add a dark mode.',
    });
    expect(res.ok).toBe(true);
    expect(res.store?.admin.feedback[0].field).toBe('Feature request');
    expect(res.store?.admin.feedback[0].fixed).toBe(false);
  });
});
