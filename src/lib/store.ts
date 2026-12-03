import {
  calculateBill,
  type BillBreakdown,
  type ConsumerCategory,
  type MeterPhase,
} from './tariff';
import { DEFAULT_TARIFF_TABLE, type TariffTable } from './tariffTable';

export type LanguageCode = 'ur' | 'ro' | 'pa' | 'pa-ro' | 'en';
export type BillSource = 'upload' | 'sample' | 'manual' | 'reference';
export type AccountRole = 'admin' | 'user';

export const ADMIN_EMAIL = 'gshan786ali@gmail.com';

/**
 * Pre-seeded admin credential (owner order, Dec 3 2026): the owner logs in directly
 * with the email + password he provided — no first-run setup. ONLY the SHA-256
 * hash is stored here, never the plaintext password. Trade-off, stated plainly:
 * this hash ships in the public repo bundle, so the admin password MUST be changed
 * after the buildathon (Admin → Change Password). The hash alone cannot log anyone
 * in without the password, but it is visible to anyone who reads the code.
 */
export const ADMIN_PASSWORD_HASH =
  '10f0066437f2f1a6f578d8542be1f07bcf724f010b0eedbf4c3a07968e5aa4c6';

export interface UserAccount {
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
  role: AccountRole;
}

export interface AuthSession {
  email: string;
  name: string;
  role: AccountRole;
  loggedInAt: string;
}

export const DISCO_LIST = [
  'LESCO',
  'IESCO',
  'FESCO',
  'GEPCO',
  'MEPCO',
  'PESCO',
  'HESCO',
  'SEPCO',
  'QESCO',
  'TESCO',
  'K-Electric',
] as const;

export type DiscoName = (typeof DISCO_LIST)[number];

export interface BillRecord {
  id: string;
  label: string;
  month: string;
  disco: string;
  referenceNumber?: string;
  units: number;
  prevReading: number;
  presentReading: number;
  category: ConsumerCategory;
  sanctionedLoadKw: number;
  isFiler: boolean;
  phase: MeterPhase;
  tou?: boolean;
  peakUnits?: number;
  offPeakUnits?: number;
  mdiKw?: number;
  printedTotal?: number;
  isEstimatedReading?: boolean;
  readingDays?: number;
  arrears?: number;
  history6Months?: number[];
  charges: BillBreakdown;
  total: number;
  dueDate: string;
  source: BillSource;
  ocrConfirmed: boolean;
  createdAt: string;
}

export interface ApplianceUsageItem {
  name: string;
  watts: number;
  hoursPerDay: number;
  daysPerMonth: number;
  estimatedUnits: number;
}

export interface SavingsPlan {
  id: string;
  billId: string;
  unitTarget: number;
  applianceBreakdown: ApplianceUsageItem[];
  monthlyCheckins: { date: string; unitsUsed: number; note: string }[];
  savedRs: number;
  createdAt: string;
}

export interface ReminderItem {
  id: string;
  billId: string;
  dueDate: string;
  readingDate: string;
  done: boolean;
  label: string;
}

export interface MidMonthEntry {
  id: string;
  billId: string;
  readingDate: string;
  reading: number;
  prevReading: number;
  unitsSoFar: number;
  unitsLeftToSlab: number;
  viaPhoto: boolean;
}

export interface ComplaintRecord {
  id: string;
  billId: string;
  complaintNumber: string;
  channel: '118' | 'CCMS' | 'SDO';
  status: 'filed' | 'acknowledged' | 'in_review' | 'resolved';
  nextStep: string;
  escalationStage: '118' | 'SDO' | 'XEN' | 'NEPRA';
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  name: string;
  language: LanguageCode;
  referralCode?: string;
  referrals: string[];
  proUnlocked: boolean;
  bigText?: boolean;
  streakMonths: number;
  history6Months: number[];
}

export interface TipItem {
  id: string;
  titleEn: string;
  titleUr: string;
  titleRo: string;
  unitsSavedEstimate: number;
  category: 'cooling' | 'slab' | 'appliances' | 'solar';
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  date: string;
  active: boolean;
}

export interface FeedbackItem {
  id: string;
  billId?: string;
  field: string;
  ocrValue: string;
  correctedValue: string;
  note: string;
  fixed: boolean;
  createdAt: string;
}

export interface AnalyticsCounters {
  billsChecked: number;
  plansMade: number;
  lettersGenerated: number;
  solarQuotes: number;
  users: number;
  monthlyUsage: Record<string, number>;
  topQuestions: { question: string; count: number }[];
}

export interface PricingPlan {
  id: string;
  name: string;
  priceRs: number;
  period: 'month' | 'once';
  features: string;
  active: boolean;
}

export type AdNetworkId = 'adsense' | 'adsterra' | 'monetag' | 'other';

export interface AdNetworkConfig {
  id: AdNetworkId;
  name: string;
  code: string;
  enabled: boolean;
  placements: string[];
}

export interface AdConfig {
  enabled: boolean;
  networks: AdNetworkConfig[];
}

export interface PaymentMethodConfig {
  id: string;
  name: string;
  detail: string;
  enabled: boolean;
}

export type AiModelKind = 'text' | 'image' | 'voice' | 'video';

export interface AiModelConfig {
  id: string;
  provider: string;
  model: string;
  kind: AiModelKind;
  apiKey: string;
  freeTier: boolean;
  enabled: boolean;
  note: string;
}

export interface SeoConfig {
  googleSearchConsole: string;
  googleAnalyticsId: string;
  googleTagManagerId: string;
  bingVerification: string;
  robotsAllowed: boolean;
}

export interface SiteHealthCheck {
  id: string;
  label: string;
  status: 'pass' | 'fail';
  detail: string;
}

export interface AdminState {
  email: string;
  passwordHash: string | null;
  failedLoginAttempts?: number;
  lockedUntil?: number | null;
  sampleBills: BillRecord[];
  tips: TipItem[];
  announcements: AnnouncementItem[];
  analytics: AnalyticsCounters;
  feedback: FeedbackItem[];
  plansEnabled: boolean;
  plans: PricingPlan[];
  ads: AdConfig;
  payments: PaymentMethodConfig[];
  aiModels: AiModelConfig[];
  seo: SeoConfig;
  siteHealth: { lastCheckedAt: string | null; checks: SiteHealthCheck[] };
}

export interface SiteStats {
  visits: number;
  installs: number;
  launchedAt: string;
}

export interface AppStore {
  version: number;
  bills: BillRecord[];
  tariff: TariffTable;
  plans: SavingsPlan[];
  reminders: ReminderItem[];
  midmonth: MidMonthEntry[];
  complaints: ComplaintRecord[];
  users: UserProfile;
  accounts?: UserAccount[];
  admin: AdminState;
  siteStats: SiteStats;
}

const STORAGE_KEY = 'bijlibuddy_store_v1';
const SESSION_KEY = 'bijlibuddy_session_v1';
const STORE_VERSION = 1;
const LOCKOUT_MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

function createSeedSampleBills(tariff: TariffTable): BillRecord[] {
  const billACharges = calculateBill(
    {
      units: 150,
      category: 'protected',
      sanctionedLoadKw: 2,
      isFiler: true,
      phase: 'single',
      disco: 'LESCO',
      billMonth: '2026-11',
    },
    tariff
  );

  const billBCharges = calculateBill(
    {
      units: 320,
      category: 'unprotected',
      sanctionedLoadKw: 1,
      isFiler: true,
      phase: 'single',
      disco: 'LESCO',
      billMonth: '2026-11',
    },
    tariff
  );

  const billCCharges = calculateBill(
    {
      units: 650,
      category: 'unprotected',
      sanctionedLoadKw: 2,
      isFiler: true,
      phase: 'single',
      disco: 'LESCO',
      billMonth: '2026-11',
    },
    tariff
  );

  return [
    {
      id: 'sample-bill-a',
      label: 'Sample A — 150 units (Protected)',
      month: '2026-11',
      disco: 'LESCO',
      referenceNumber: '14112345678901',
      units: 150,
      prevReading: 12400,
      presentReading: 12550,
      category: 'protected',
      sanctionedLoadKw: 2,
      isFiler: true,
      phase: 'single',
      readingDays: 30,
      history6Months: [142, 165, 180, 174, 158, 150],
      charges: billACharges,
      total: billACharges.total,
      dueDate: '2026-12-12',
      source: 'sample',
      ocrConfirmed: true,
      createdAt: '2026-11-28T09:00:00.000Z',
    },
    {
      id: 'sample-bill-b',
      label: 'Sample B — 320 units (Unprotected)',
      month: '2026-11',
      disco: 'LESCO',
      referenceNumber: '14112345678902',
      units: 320,
      prevReading: 24100,
      presentReading: 24420,
      category: 'unprotected',
      sanctionedLoadKw: 1,
      isFiler: true,
      phase: 'single',
      readingDays: 30,
      history6Months: [195, 240, 290, 310, 285, 320],
      charges: billBCharges,
      total: billBCharges.total,
      dueDate: '2026-12-14',
      source: 'sample',
      ocrConfirmed: true,
      createdAt: '2026-11-28T09:05:00.000Z',
    },
    {
      id: 'sample-bill-c',
      label: 'Sample C — 650 units (Estimated Reading)',
      month: '2026-11',
      disco: 'LESCO',
      referenceNumber: '14112345678903',
      units: 650,
      prevReading: 38200,
      presentReading: 38850,
      category: 'unprotected',
      sanctionedLoadKw: 2,
      isFiler: true,
      phase: 'single',
      isEstimatedReading: true,
      readingDays: 35,
      history6Months: [380, 410, 440, 460, 420, 650],
      charges: billCCharges,
      total: billCCharges.total,
      dueDate: '2026-12-15',
      source: 'sample',
      ocrConfirmed: true,
      createdAt: '2026-11-28T09:10:00.000Z',
    },
  ];
}

const SEED_TIPS: TipItem[] = [
  {
    id: 'tip-1',
    titleEn: 'Keep AC at 26°C instead of 20°C to save ~30% cooling units',
    titleUr: 'AC ko 26°C par chalayein — 20°C ke muqable ~30% kam units',
    titleRo: 'AC 26°C par rakhein — ~30% bijli bachti hai',
    unitsSavedEstimate: 45,
    category: 'cooling',
  },
  {
    id: 'tip-2',
    titleEn: 'Stay at or below 200 units every single month for 6 months to protect your rate',
    titleUr: '6 mahine lagatar 200 ya kam units rakhein warna protected rate khatam ho jata hai',
    titleRo: 'Har mahine <= 200 units rakhein taake protected status na toote',
    unitsSavedEstimate: 30,
    category: 'slab',
  },
  {
    id: 'tip-3',
    titleEn: 'Run water pump and iron in the morning/off-peak hours',
    titleUr: 'Pani ki motor aur istari din ke off-peak waqt mein chalayein',
    titleRo: 'Motor aur istari shaam ke peak hours ke bajaye din mein chalayein',
    unitsSavedEstimate: 20,
    category: 'appliances',
  },
];

const SEED_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Nov 2026 FCA Updated (S.R.O. 2094(I)/2026)',
    body: 'FCA for Nov 2026 bills is Rs 2.3673/unit. Electricity duty = Rs 0 (Punjab domestic) & PTV fee removed.',
    date: '2026-11-06',
    active: true,
  },
  {
    id: 'ann-2',
    title: 'Protected Status Guardian Active',
    body: 'Check your meter mid-month before crossing 200 units — 1 extra unit costs thousands over 6 months.',
    date: '2026-12-01',
    active: true,
  },
];

export function createInitialStore(): AppStore {
  const tariff: TariffTable = structuredClone(DEFAULT_TARIFF_TABLE);
  const sampleBills = createSeedSampleBills(tariff);

  return {
    version: STORE_VERSION,
    bills: [...sampleBills],
    tariff,
    plans: [],
    reminders: [],
    midmonth: [],
    complaints: [],
    users: {
      name: 'Guest Household',
      language: 'ro',
      referralCode: 'BB-PK-200',
      referrals: [],
      proUnlocked: false,
      bigText: false,
      streakMonths: 1,
      history6Months: [142, 165, 180, 174, 158, 150],
    },
    accounts: [
      {
        email: ADMIN_EMAIL,
        name: 'BijliBuddy Admin',
        passwordHash: ADMIN_PASSWORD_HASH,
        createdAt: '2026-12-03T00:00:00.000Z',
        role: 'admin',
      },
    ],
    siteStats: { visits: 0, installs: 0, launchedAt: '2026-12-03' },
    admin: {
      email: ADMIN_EMAIL,
      passwordHash: ADMIN_PASSWORD_HASH, // Pre-seeded (owner order Dec 3): hash only, never plaintext
      failedLoginAttempts: 0,
      lockedUntil: null,
      sampleBills,
      tips: SEED_TIPS,
      announcements: SEED_ANNOUNCEMENTS,
      analytics: {
        billsChecked: 3,
        plansMade: 0,
        lettersGenerated: 0,
        solarQuotes: 0,
        users: 1,
        monthlyUsage: { '2026-11': 3 },
        topQuestions: [],
      },
      feedback: [],
      plansEnabled: false,
      plans: [
        {
          id: 'plan-free',
          name: 'Free',
          priceRs: 0,
          period: 'month',
          features: 'Bill check, 6-agent explainer, Guardian, solar simulator',
          active: true,
        },
        {
          id: 'plan-pro',
          name: 'Pro',
          priceRs: 499,
          period: 'month',
          features: 'Unlimited bills, monthly history, reminders, priority agent answers',
          active: false,
        },
        {
          id: 'plan-agent',
          name: 'Agent for Business',
          priceRs: 4999,
          period: 'month',
          features: 'Agent on your own site, multi-model answers, WhatsApp alerts',
          active: false,
        },
      ],
      ads: {
        enabled: false,
        networks: [
          { id: 'adsense', name: 'Google AdSense', code: '', enabled: false, placements: ['home-top', 'result-bottom'] },
          { id: 'adsterra', name: 'Adsterra', code: '', enabled: false, placements: ['home-top'] },
          { id: 'monetag', name: 'Monetag', code: '', enabled: false, placements: ['home-top'] },
          { id: 'other', name: 'Other network', code: '', enabled: false, placements: [] },
        ],
      },
      payments: [
        { id: 'pay-jazzcash', name: 'JazzCash', detail: '', enabled: false },
        { id: 'pay-easypaisa', name: 'Easypaisa', detail: '', enabled: false },
        { id: 'pay-bank', name: 'Bank Transfer', detail: '', enabled: false },
        { id: 'pay-paypal', name: 'PayPal (International)', detail: '', enabled: false },
        { id: 'pay-card', name: 'Debit / Credit Card', detail: '', enabled: false },
      ],
      aiModels: [
        {
          id: 'model-crew',
          provider: 'BijliBuddy (built-in)',
          model: '6-Agent Crew + 44 verified Q&As',
          kind: 'text',
          apiKey: '',
          freeTier: true,
          enabled: true,
          note: 'Local, deterministic — no key needed, no cost.',
        },
        {
          id: 'model-tariff',
          provider: 'BijliBuddy (built-in)',
          model: 'NEPRA tariff engine (S.R.O. 279(I)/2026)',
          kind: 'text',
          apiKey: '',
          freeTier: true,
          enabled: true,
          note: 'Deterministic rupee math — never uses an LLM for figures.',
        },
        {
          id: 'model-gemini',
          provider: 'Google AI Studio',
          model: 'Gemini (free tier)',
          kind: 'text',
          apiKey: '',
          freeTier: true,
          enabled: false,
          note: 'Paste a free AI Studio key to enable model narration (/api/explain).',
        },
        {
          id: 'model-openai',
          provider: 'OpenAI',
          model: 'GPT (free tier)',
          kind: 'text',
          apiKey: '',
          freeTier: true,
          enabled: false,
          note: 'Optional — only used when a key is saved here.',
        },
      ],
      seo: {
        googleSearchConsole: '',
        googleAnalyticsId: '',
        googleTagManagerId: '',
        bingVerification: '',
        robotsAllowed: true,
      },
      siteHealth: { lastCheckedAt: null, checks: [] },
    },
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadStore(): AppStore {
  const storage = getStorage();
  if (!storage) return createInitialStore();

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialStore();
      saveStore(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppStore>;
    if (!parsed || parsed.version !== STORE_VERSION || !parsed.tariff) {
      const initial = createInitialStore();
      saveStore(initial);
      return initial;
    }
    const normalized = parsed as AppStore;
    if (!Array.isArray(normalized.accounts)) {
      normalized.accounts = [];
    }
    if (
      normalized.admin &&
      normalized.admin.email === 'gshan0909ali@gmail.com' &&
      normalized.admin.passwordHash === null
    ) {
      normalized.admin.email = ADMIN_EMAIL;
    }
    // v2 migration: pre-seeded admin login (owner order Dec 3) + new admin sections.
    if (!normalized.siteStats) {
      normalized.siteStats = { visits: 0, installs: 0, launchedAt: '2026-12-03' };
    }
    if (normalized.admin) {
      const defaults = createInitialStore().admin;
      const a = normalized.admin as Partial<AdminState>;
      if (a.passwordHash == null && (a.email ?? '').toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        a.passwordHash = ADMIN_PASSWORD_HASH;
      }
      if (a.plansEnabled === undefined) a.plansEnabled = defaults.plansEnabled;
      if (!Array.isArray(a.plans)) a.plans = defaults.plans;
      if (!a.ads) a.ads = defaults.ads;
      if (!Array.isArray(a.payments)) a.payments = defaults.payments;
      if (!Array.isArray(a.aiModels)) a.aiModels = defaults.aiModels;
      if (!a.seo) a.seo = defaults.seo;
      if (!a.siteHealth) a.siteHealth = defaults.siteHealth;
      if (
        a.passwordHash === ADMIN_PASSWORD_HASH &&
        !normalized.accounts.some(
          (acc) => acc.email.toLowerCase() === ADMIN_EMAIL.toLowerCase() && acc.role === 'admin'
        )
      ) {
        normalized.accounts.push({
          email: ADMIN_EMAIL,
          name: 'BijliBuddy Admin',
          passwordHash: ADMIN_PASSWORD_HASH,
          createdAt: '2026-12-03T00:00:00.000Z',
          role: 'admin',
        });
      }
    }
    return normalized;
  } catch {
    const initial = createInitialStore();
    saveStore(initial);
    return initial;
  }
}

export function saveStore(store: AppStore): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetStore(): AppStore {
  const initial = createInitialStore();
  saveStore(initial);
  return initial;
}

/**
 * Hashes a password with SHA-256 via Web Crypto API (never stored plaintext).
 */
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function loadSession(): AuthSession | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed || !parsed.email || (parsed.role !== 'admin' && parsed.role !== 'user')) {
      return null;
    }
    return {
      email: parsed.email,
      name: parsed.name || parsed.email,
      role: parsed.role,
      loggedInAt: parsed.loggedInAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    if (!session) {
      storage.removeItem(SESSION_KEY);
    } else {
      storage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

export async function setupAdminAccount(
  email: string,
  password: string
): Promise<{ ok: boolean; message: string; session?: AuthSession; store?: AppStore }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@')) {
    return { ok: false, message: 'Enter a valid admin email address.' };
  }
  if (cleanEmail !== ADMIN_EMAIL.toLowerCase()) {
    return { ok: false, message: `Admin account email must be ${ADMIN_EMAIL}.` };
  }
  if (password.length < 12) {
    return { ok: false, message: 'Admin password must be at least 12 characters.' };
  }

  const digest = await hashPassword(password);
  const current = loadStore();
  const existingAccounts = current.accounts ?? [];
  const adminAccount: UserAccount = {
    email: ADMIN_EMAIL,
    name: 'BijliBuddy Admin',
    passwordHash: digest,
    createdAt: new Date().toISOString(),
    role: 'admin',
  };
  const nextAccounts = [
    adminAccount,
    ...existingAccounts.filter((a) => a.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()),
  ];

  const updated: AppStore = {
    ...current,
    accounts: nextAccounts,
    admin: {
      ...current.admin,
      email: ADMIN_EMAIL,
      passwordHash: digest,
      failedLoginAttempts: 0,
      lockedUntil: null,
    },
  };
  saveStore(updated);

  const session: AuthSession = {
    email: ADMIN_EMAIL,
    name: 'BijliBuddy Admin',
    role: 'admin',
    loggedInAt: new Date().toISOString(),
  };
  saveSession(session);
  return { ok: true, message: 'Admin account created.', session, store: updated };
}

export async function registerUserAccount(
  name: string,
  email: string,
  password: string
): Promise<{ ok: boolean; message: string; session?: AuthSession }> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (cleanName.length < 2) {
    return { ok: false, message: 'Enter your name (at least 2 characters).' };
  }
  if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    return { ok: false, message: 'Enter a valid email address.' };
  }
  if (cleanEmail === ADMIN_EMAIL.toLowerCase()) {
    return {
      ok: false,
      message: 'This email is reserved for the admin account. Please sign in at Login or /admin.',
    };
  }
  if (password.length < 8) {
    return { ok: false, message: 'Password must be at least 8 characters.' };
  }

  const current = loadStore();
  const existing = current.accounts ?? [];
  if (existing.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return { ok: false, message: 'An account with this email already exists. Sign in instead.' };
  }

  const passwordHash = await hashPassword(password);
  const newAccount: UserAccount = {
    email: cleanEmail,
    name: cleanName,
    passwordHash,
    createdAt: new Date().toISOString(),
    role: 'user',
  };

  const updated: AppStore = {
    ...current,
    accounts: [newAccount, ...existing],
    users: {
      ...current.users,
      name: cleanName,
    },
    admin: {
      ...current.admin,
      analytics: {
        ...current.admin.analytics,
        users: current.admin.analytics.users + 1,
      },
    },
  };
  saveStore(updated);

  const session: AuthSession = {
    email: cleanEmail,
    name: cleanName,
    role: 'user',
    loggedInAt: new Date().toISOString(),
  };
  saveSession(session);
  return { ok: true, message: 'Account created.', session };
}

export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  message: string;
  session?: AuthSession;
  needsAdminSetup?: boolean;
  store?: AppStore;
}> {
  const cleanEmail = email.trim().toLowerCase();
  const current = loadStore();

  // Check admin account first
  if (cleanEmail === current.admin.email.trim().toLowerCase() || cleanEmail === ADMIN_EMAIL.toLowerCase()) {
    if (current.admin.passwordHash === null) {
      return {
        ok: false,
        needsAdminSetup: true,
        message: 'Admin account has not been set up on this browser yet. Create it on /admin first.',
      };
    }
    if (current.admin.lockedUntil && current.admin.lockedUntil > Date.now()) {
      const minsLeft = Math.ceil((current.admin.lockedUntil - Date.now()) / 60000);
      return {
        ok: false,
        message: `Too many failed attempts. Locked for ~${minsLeft} minute(s).`,
        store: current,
      };
    }
    const digest = await hashPassword(password);
    if (digest !== current.admin.passwordHash) {
      const nextAttempts = (current.admin.failedLoginAttempts ?? 0) + 1;
      const lockedUntil =
        nextAttempts >= LOCKOUT_MAX_ATTEMPTS ? Date.now() + LOCKOUT_WINDOW_MS : null;
      const updated: AppStore = {
        ...current,
        admin: {
          ...current.admin,
          failedLoginAttempts: lockedUntil ? 0 : nextAttempts,
          lockedUntil,
        },
      };
      saveStore(updated);
      return {
        ok: false,
        message: lockedUntil
          ? 'Too many failed attempts. Account locked for 15 minutes.'
          : 'Invalid email or password.',
        store: updated,
      };
    }

    const updated: AppStore = {
      ...current,
      admin: { ...current.admin, failedLoginAttempts: 0, lockedUntil: null },
    };
    saveStore(updated);
    const session: AuthSession = {
      email: current.admin.email,
      name: 'BijliBuddy Admin',
      role: 'admin',
      loggedInAt: new Date().toISOString(),
    };
    saveSession(session);
    return { ok: true, message: 'Signed in as admin.', session, store: updated };
  }

  // Standard user account lookup
  const account = (current.accounts ?? []).find(
    (u) => u.email.toLowerCase() === cleanEmail && u.role === 'user'
  );
  if (!account) {
    return { ok: false, message: 'Invalid email or password.' };
  }
  const digest = await hashPassword(password);
  if (digest !== account.passwordHash) {
    return { ok: false, message: 'Invalid email or password.' };
  }

  const updated: AppStore = {
    ...current,
    users: { ...current.users, name: account.name },
  };
  saveStore(updated);

  const session: AuthSession = {
    email: account.email,
    name: account.name,
    role: 'user',
    loggedInAt: new Date().toISOString(),
  };
  saveSession(session);
  return { ok: true, message: 'Signed in.', session, store: updated };
}

export async function changeAccountPassword(
  email: string,
  role: AccountRole,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; message: string; store?: AppStore }> {
  const current = loadStore();
  const minLen = role === 'admin' ? 12 : 8;
  if (newPassword.length < minLen) {
    return { ok: false, message: `New password must be at least ${minLen} characters.` };
  }

  const oldDigest = await hashPassword(currentPassword);
  const newDigest = await hashPassword(newPassword);

  if (role === 'admin') {
    if (oldDigest !== current.admin.passwordHash) {
      return { ok: false, message: 'Current password is incorrect.' };
    }
    const nextAccounts = (current.accounts ?? []).map((a) =>
      a.role === 'admin' ? { ...a, passwordHash: newDigest } : a
    );
    const updated: AppStore = {
      ...current,
      accounts: nextAccounts,
      admin: { ...current.admin, passwordHash: newDigest },
    };
    saveStore(updated);
    return { ok: true, message: 'Admin password updated (SHA-256 hash saved locally).', store: updated };
  }

  const cleanEmail = email.trim().toLowerCase();
  const target = (current.accounts ?? []).find(
    (a) => a.email.toLowerCase() === cleanEmail && a.role === 'user'
  );
  if (!target) {
    return { ok: false, message: 'Account not found.' };
  }
  if (oldDigest !== target.passwordHash) {
    return { ok: false, message: 'Current password is incorrect.' };
  }
  const updated: AppStore = {
    ...current,
    accounts: (current.accounts ?? []).map((a) =>
      a.email.toLowerCase() === cleanEmail ? { ...a, passwordHash: newDigest } : a
    ),
  };
  saveStore(updated);
  return { ok: true, message: 'Password updated (SHA-256 hash saved locally).', store: updated };
}

export function updateUserDisplayName(email: string, nextName: string): AppStore {
  const cleanName = nextName.trim();
  const current = loadStore();
  if (!cleanName) return current;
  const cleanEmail = email.trim().toLowerCase();
  const updated: AppStore = {
    ...current,
    users: { ...current.users, name: cleanName },
    accounts: (current.accounts ?? []).map((a) =>
      a.email.toLowerCase() === cleanEmail ? { ...a, name: cleanName } : a
    ),
  };
  saveStore(updated);
  const sess = loadSession();
  if (sess && sess.email.toLowerCase() === cleanEmail) {
    saveSession({ ...sess, name: cleanName });
  }
  return updated;
}

/**
 * Updates the active tariff table and recalculates sample bills dynamically.
 */
export function updateTariffInStore(
  store: AppStore,
  nextTariff: TariffTable
): AppStore {
  const updatedSamples = store.admin.sampleBills.map((bill) => {
    const charges = calculateBill(
      {
        units: bill.units,
        category: bill.category,
        sanctionedLoadKw: bill.sanctionedLoadKw,
        isFiler: bill.isFiler,
        phase: bill.phase,
        tou: bill.tou,
        peakUnits: bill.peakUnits,
        offPeakUnits: bill.offPeakUnits,
        mdiKw: bill.mdiKw,
        disco: bill.disco,
        billMonth: bill.month,
      },
      nextTariff
    );
    return { ...bill, charges, total: charges.total };
  });

  const nextStore: AppStore = {
    ...store,
    tariff: nextTariff,
    bills: store.bills.map((b) => {
      if (b.source !== 'sample') return b;
      const match = updatedSamples.find((s) => s.id === b.id);
      return match ?? b;
    }),
    admin: {
      ...store.admin,
      sampleBills: updatedSamples,
    },
  };
  saveStore(nextStore);
  return nextStore;
}

/**
 * Redeems a friend's referral code (local demo of dual-sided Pro plan unlock).
 */
export function redeemReferralCode(
  store: AppStore,
  rawCode: string
): { ok: boolean; message: string; store: AppStore } {
  const code = rawCode.trim().toUpperCase();
  const ownCode = (store.users.referralCode || 'BB-PK-200').toUpperCase();

  if (code.length < 4) {
    return { ok: false, message: 'Enter a valid referral code (at least 4 characters).', store };
  }
  if (code === ownCode) {
    return { ok: false, message: 'Cannot redeem your own referral code — enter a friend’s code.', store };
  }
  if (store.users.referrals.includes(code)) {
    return { ok: false, message: 'This referral code has already been redeemed.', store };
  }

  const nextStore: AppStore = {
    ...store,
    users: {
      ...store.users,
      referrals: [...store.users.referrals, code],
      proUnlocked: true,
    },
  };
  saveStore(nextStore);
  return {
    ok: true,
    message: `Referral ${code} applied! Pro Savings Plan unlocked for both sides (local demo).`,
    store: nextStore,
  };
}

export function recordCrewQuestion(questionText: string): void {
  const q = questionText.trim();
  if (!q) return;
  const store = loadStore();
  const existing = store.admin.analytics.topQuestions;
  const idx = existing.findIndex((item) => item.question.toLowerCase() === q.toLowerCase());
  const nextTop =
    idx >= 0
      ? existing.map((item, i) => (i === idx ? { ...item, count: item.count + 1 } : item))
      : [{ question: q, count: 1 }, ...existing].slice(0, 15);

  saveStore({
    ...store,
    admin: {
      ...store.admin,
      analytics: {
        ...store.admin.analytics,
        topQuestions: nextTop.sort((a, b) => b.count - a.count),
      },
    },
  });
}

export function recordSolarQuoteAnalytics(): void {
  const store = loadStore();
  saveStore({
    ...store,
    admin: {
      ...store.admin,
      analytics: {
        ...store.admin.analytics,
        solarQuotes: store.admin.analytics.solarQuotes + 1,
      },
    },
  });
}

export function recordPlanAnalytics(): void {
  const store = loadStore();
  saveStore({
    ...store,
    admin: {
      ...store.admin,
      analytics: {
        ...store.admin.analytics,
        plansMade: store.admin.analytics.plansMade + 1,
      },
    },
  });
}

/**
 * Exports checked bills & history as JSON so users can back up before clearing cache.
 */
export function exportBillsJson(store: AppStore): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'BijliBuddy',
      bills: store.bills,
    },
    null,
    2
  );
}

/**
 * Imports previously exported bills JSON, recomputing charges deterministically.
 */
export function importBillsJson(
  store: AppStore,
  rawJson: string
): { ok: boolean; count: number; message: string; store: AppStore } {
  try {
    const parsed = JSON.parse(rawJson) as { bills?: unknown[] };
    if (!parsed || !Array.isArray(parsed.bills)) {
      return { ok: false, count: 0, message: 'Invalid backup JSON (missing bills array).', store };
    }
    const existingIds = new Set(store.bills.map((b) => b.id));
    const imported: BillRecord[] = [];
    for (const item of parsed.bills) {
      const rec = item as Partial<BillRecord>;
      if (!rec || typeof rec.units !== 'number' || !rec.category) continue;
      const id = rec.id && !existingIds.has(rec.id) ? rec.id : `imp-${Date.now()}-${imported.length}`;
      const charges = calculateBill(
        {
          units: rec.units,
          category: rec.category,
          sanctionedLoadKw: rec.sanctionedLoadKw ?? 1,
          isFiler: rec.isFiler ?? true,
          phase: rec.phase ?? 'single',
          tou: rec.tou,
          peakUnits: rec.peakUnits,
          offPeakUnits: rec.offPeakUnits,
          mdiKw: rec.mdiKw,
        },
        store.tariff
      );
      imported.push({
        id,
        label: rec.label || `${rec.units} units (${charges.effectiveCategory})`,
        month: rec.month || new Date().toISOString().slice(0, 7),
        disco: rec.disco || 'LESCO',
        referenceNumber: rec.referenceNumber,
        units: charges.units,
        prevReading: rec.prevReading ?? 0,
        presentReading: rec.presentReading ?? charges.units,
        category: rec.category,
        sanctionedLoadKw: charges.sanctionedLoadKw,
        isFiler: charges.isFiler,
        phase: charges.phase,
        tou: charges.tou,
        peakUnits: charges.peakUnits,
        offPeakUnits: charges.offPeakUnits,
        mdiKw: charges.mdiKw,
        printedTotal: rec.printedTotal,
        isEstimatedReading: rec.isEstimatedReading,
        readingDays: rec.readingDays,
        arrears: rec.arrears,
        history6Months: rec.history6Months,
        charges,
        total: charges.total,
        dueDate: rec.dueDate || '2026-12-15',
        source: rec.source || 'manual',
        ocrConfirmed: Boolean(rec.ocrConfirmed),
        createdAt: rec.createdAt || new Date().toISOString(),
      });
    }
    const nextStore: AppStore = {
      ...store,
      bills: [...imported, ...store.bills],
    };
    saveStore(nextStore);
    return {
      ok: true,
      count: imported.length,
      message: `Imported ${imported.length} bill(s) cleanly.`,
      store: nextStore,
    };
  } catch {
    return { ok: false, count: 0, message: 'Could not parse JSON file.', store };
  }
}


/**
 * Merges a partial AdminState patch into the stored admin config and saves it.
 * Used by the v2 admin sections (plans, ads, payments, AI models, SEO, health).
 */
export function patchAdmin(patch: Partial<AdminState>): AppStore {
  const current = loadStore();
  const updated: AppStore = {
    ...current,
    admin: { ...current.admin, ...patch },
  };
  saveStore(updated);
  return updated;
}

/**
 * Changes a user account's email (requires the current password).
 * Updates the account record, the display profile and the active session.
 */
export async function changeAccountEmail(
  currentEmail: string,
  currentPassword: string,
  newEmail: string
): Promise<{ ok: boolean; message: string; store?: AppStore; session?: AuthSession }> {
  const cleanCurrent = currentEmail.trim().toLowerCase();
  const cleanNew = newEmail.trim().toLowerCase();
  if (!cleanNew.includes('@') || !cleanNew.includes('.')) {
    return { ok: false, message: 'Enter a valid new email address.' };
  }
  if (cleanNew === cleanCurrent) {
    return { ok: false, message: 'New email is the same as the current one.' };
  }
  if (cleanNew === ADMIN_EMAIL.toLowerCase()) {
    return { ok: false, message: 'This email is reserved for the admin account.' };
  }
  const current = loadStore();
  const target = (current.accounts ?? []).find(
    (a) => a.email.toLowerCase() === cleanCurrent && a.role === 'user'
  );
  if (!target) {
    return { ok: false, message: 'Account not found.' };
  }
  if ((current.accounts ?? []).some((a) => a.email.toLowerCase() === cleanNew)) {
    return { ok: false, message: 'Another account already uses this email.' };
  }
  const digest = await hashPassword(currentPassword);
  if (digest !== target.passwordHash) {
    return { ok: false, message: 'Current password is incorrect.' };
  }
  const updated: AppStore = {
    ...current,
    accounts: (current.accounts ?? []).map((a) =>
      a.email.toLowerCase() === cleanCurrent ? { ...a, email: cleanNew } : a
    ),
  };
  saveStore(updated);
  const sess = loadSession();
  const nextSession =
    sess && sess.email.toLowerCase() === cleanCurrent
      ? { ...sess, email: cleanNew }
      : sess;
  if (nextSession) saveSession(nextSession);
  return {
    ok: true,
    message: 'Email updated.',
    store: updated,
    session: nextSession ?? undefined,
  };
}

/**
 * Saves a public feedback / contact message into the admin feedback inbox.
 * Stored locally in the browser; the admin reviews it under Feedback Inbox.
 */
export function submitPublicFeedback(input: {
  name?: string;
  category: string;
  message: string;
  billId?: string;
}): { ok: boolean; message: string; store?: AppStore } {
  const text = input.message.trim();
  if (text.length < 4) {
    return { ok: false, message: 'Please write a short message (at least 4 characters).' };
  }
  const current = loadStore();
  const item: FeedbackItem = {
    id: `fb-${Date.now()}`,
    billId: input.billId,
    field: input.category,
    ocrValue: '',
    correctedValue: input.name?.trim() || 'Guest',
    note: text,
    fixed: false,
    createdAt: new Date().toISOString(),
  };
  const updated: AppStore = {
    ...current,
    admin: { ...current.admin, feedback: [item, ...current.admin.feedback] },
  };
  saveStore(updated);
  return { ok: true, message: 'Thank you — your message was saved for the admin.', store: updated };
}

/**
 * Deletes a user account (admin only). The admin account can never be deleted.
 */
export function deleteUserAccount(email: string): AppStore {
  const current = loadStore();
  const clean = email.trim().toLowerCase();
  if (clean === ADMIN_EMAIL.toLowerCase()) return current;
  const updated: AppStore = {
    ...current,
    accounts: (current.accounts ?? []).filter((a) => a.email.toLowerCase() !== clean),
  };
  saveStore(updated);
  return updated;
}
