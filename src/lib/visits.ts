import { loadStore, saveStore } from './store';

/**
 * Honest visit counter: counts REAL visits in this browser only (localStorage).
 * No server, no invented numbers — the count starts at 0 on first launch
 * (Dec 3, 2026) and grows only when a real person opens the site.
 * Labelled on the site as "visits (this browser)".
 */

function getSessionStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'sessionStorage' in globalThis) {
      return globalThis.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function hasLocalStorage(): boolean {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis;
  } catch {
    return false;
  }
}

/** Counts one visit per browser session. Returns the new total. */
export function recordVisitOnce(): number {
  const session = getSessionStorage();
  const current = loadStore().siteStats?.visits ?? 0;
  if (!session || !hasLocalStorage()) return current;
  try {
    if (session.getItem('bb_visit_recorded') === '1') {
      return current;
    }
    const store = loadStore();
    const next = (store.siteStats?.visits ?? 0) + 1;
    saveStore({ ...store, siteStats: { ...(store.siteStats ?? { visits: 0, installs: 0, launchedAt: '2026-12-03' }), visits: next } });
    session.setItem('bb_visit_recorded', '1');
    return next;
  } catch {
    return current;
  }
}

export function getVisits(): number {
  try {
    return loadStore().siteStats?.visits ?? 0;
  } catch {
    return 0;
  }
}

/** Counts a real PWA install acceptance. Returns the new total. */
export function recordInstall(): number {
  const current = loadStore().siteStats?.installs ?? 0;
  if (!hasLocalStorage()) return current;
  try {
    const store = loadStore();
    const next = (store.siteStats?.installs ?? 0) + 1;
    saveStore({ ...store, siteStats: { ...(store.siteStats ?? { visits: 0, installs: 0, launchedAt: '2026-12-03' }), installs: next } });
    return next;
  } catch {
    return current;
  }
}

export function getInstalls(): number {
  try {
    return loadStore().siteStats?.installs ?? 0;
  } catch {
    return 0;
  }
}
