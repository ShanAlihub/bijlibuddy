# BUILD-LOG.md — BijliBuddy (Apna Bijli Bill Agent)

## Stage 1 — Scaffold + Deterministic Tariff Engine (Completed)

### 1. What Was Built
- **Project Scaffold (`/home/hatch/workspace/projects/gdg-buildathon-2/bijlibuddy`):**
  - Vite 6 + React 19 + TypeScript 5.8 + `HashRouter` (`react-router-dom`) + custom CSS + `localStorage` persistence.
  - Installed dependencies: `react`, `react-dom`, `react-router-dom`, `tesseract.js`, `jspdf`, plus `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`.
  - Minimal placeholder shell in `src/App.tsx`, `src/main.tsx`, `src/index.css`, `index.html`.
- **Tariff Table (`src/lib/tariffTable.ts`):**
  - Separate admin-editable data object `DEFAULT_TARIFF_TABLE` with `sourceLabel` (`NEPRA S.R.O. 279(I)/2026 (Feb 2026)`) and `updatedAt` (`2026-11-06`).
  - Exact NEPRA rates:
    - Protected: 1–100 @ Rs 10.54/unit (fixed Rs 200/kW), 101–200 @ Rs 13.01/unit (fixed Rs 300/kW).
    - Unprotected: Rs 22.44 (1–100, fixed Rs 275/kW), Rs 28.91 (101–200, Rs 300/kW), Rs 33.10 (201–300, Rs 350/kW), Rs 36.46 (301–400, Rs 400/kW), Rs 38.95 (401–500, Rs 500/kW), Rs 40.22 (501–600, Rs 675/kW), Rs 41.85 (601–700, Rs 675/kW), Rs 47.20 (700+, Rs 675/kW).
    - Lifeline: 1–50 @ Rs 3.95/unit, 51–100 @ Rs 7.74/unit, fixed charge Rs 0.
    - FCA (Nov 2026 bills): Rs 2.3673/unit (`S.R.O. 2094(I)/2026`).
    - QTA (Sept–Nov 2026): Rs 0.5194/unit (`S.R.O. 1501(I)/2026`).
    - Debt servicing surcharge: Rs 3.23/unit unprotected, Rs 0.43/unit protected, Rs 0 lifeline.
    - GST: 18% on taxable subtotal.
    - Income tax: 7.5% for non-filers only when pre-income-tax total >= Rs 25,000.
    - Electricity duty: Rs 0 for Punjab domestic (collection stopped July 2025; admin-editable field).
    - No PTV fee line anywhere (removed July 2025).
    - Minimum bill: Rs 75 single-phase / Rs 150 three-phase where no fixed charge applies.
    - ToU explainer rates: peak Rs 46.85, off-peak Rs 34.53.
- **Deterministic Tariff Engine (`src/lib/tariff.ts`):**
  - Pure functions with zero network or LLM calls: `calculateBill`, `slabFor`, `isProtected`, `protectedStatusDetail`, `unitsLeftToSlab`, `cliffWarning`.
  - Full line-by-line `perLine[]` breakdown with exact rules and S.R.O. references.
- **Data Model & Seeded Store (`src/lib/store.ts`):**
  - `localStorage`-backed `AppStore` (`bills[]`, `tariff`, `plans[]`, `reminders[]`, `midmonth[]`, `complaints[]`, `users`, `admin`).
  - SHA-256 `hashPassword` helper via Web Crypto (`passwordHash: null` until admin setup; no plaintext password in code).
  - 3 seeded sample bills labelled `source: "sample"`, all totals computed dynamically via `calculateBill` (never hardcoded):
    - `sample-bill-a`: 150 units, protected (2 kW) -> **Rs 3,306**
    - `sample-bill-b`: 320 units, unprotected (1 kW) -> **Rs 16,549**
    - `sample-bill-c`: 650 units, unprotected (2 kW, `isEstimatedReading: true`, `readingDays: 35`) -> **Rs 38,383**

### 2. Test Results (`npm test`)
- Command: `npm test` (`vitest run`)
- **Result: 2 test files passed, 11 tests passed (0 failed, 0 skipped)**
  - `src/lib/store.test.ts`: 2 tests passed
  - `src/lib/tariff.test.ts`: 9 tests passed
- **Exact engine outputs (1 kW sanctioned load, Nov 2026 rates, Duty = 0, No PTV):**
  - **300 units unprotected:** `Rs 14,296` (Energy `9,930.00` + FCA `710.19` + QTA `155.82` + Debt `969.00` + Fixed `350.00` + GST `2,180.70`)
  - **301 units unprotected:** `Rs 15,594` (Energy `10,974.46` + FCA `712.56` + QTA `156.34` + Debt `972.23` + Fixed `400.00` + GST `2,378.81`)
  - **300 -> 301 slab jump:** `+Rs 1,298` (at 1 kW)
  - **200 units protected:** `Rs 3,916` (Telescopic Energy `100×10.54 + 100×13.01 = 2,355.00` + FCA `473.46` + QTA `103.88` + Debt `86.00` + Fixed `300.00` + GST `597.30`)
  - **201 units unprotected:** `Rs 9,714` (All-units Energy `201×33.10 = 6,653.10` + FCA `475.83` + QTA `104.40` + Debt `649.23` + Fixed `350.00` + GST `1,481.86`)
  - **200 -> 201 protected cliff jump:** `+Rs 5,798`
  - **0 units (2 kW protected):** `Rs 472` (Energy/FCA/QTA/Debt = 0, Fixed `400.00` + GST `72.00`)
  - **Lifeline 50 units:** `Rs 403`; **Lifeline 100 units:** `Rs 1,254`; **Lifeline 0 units (single/three-phase):** `Rs 89` / `Rs 177` (minimum bill Rs 75 / Rs 150 + 18% GST)

### 3. Spec Inconsistencies Found
1. **Oraan benchmark totals vs Nov 2026 live rates:** `SPEC.md` / `VERIFICATION.md` cite Oraan's worked examples (`300 units ≈ Rs 13,267`, `301 units ≈ Rs 14,580`, `200 protected ≈ Rs 3,827`, `201 unprotected ≈ Rs 9,037`, plus sample approximations `150 protected ≈ Rs 4,300` and `320 unprotected ≈ Rs 14,600`). As `VERIFICATION-2.md §J` itself notes, Oraan's worked examples used stale inputs (older/negative FCA, stale 1.5% Electricity Duty, and stale Rs 35 PTV fee). With the verified Nov 2026 FCA (`+Rs 2.3673/unit`), QTA (`Rs 0.5194/unit`), Debt Surcharge (`Rs 3.23/unit`), 18% GST, Duty = `0`, and no PTV fee, even with zero fixed charges `300 × (33.10 + 2.3673 + 0.5194 + 3.23) × 1.18 = Rs 13,883`, so Rs 13,267 is mathematically impossible under Nov 2026 rates. Our engine computes strictly from the Nov 2026 tariff table without hardcoding totals.
2. **Protected slab rule wording:** The spec states *"the slab rate applies to ALL units"*, whereas `TRAINING-QA.md` Q5 states Protected 101–200 is telescopic (`100 × 10.54 + 80 × 13.01 = Rs 2,095`) and Unprotected applies the slab rate to all units (`180 × 28.91 = Rs 5,204`). Implemented per real NEPRA S.R.O. 279(I)/2026 rules (telescopic for Protected 1–200; all-units slab rate for Unprotected).
3. **Intermediate fixed-charge tiers:** The prompt lists `Rs 275/kW (1–100)`, `Rs 300/kW (101–200)`, and `Rs 675/kW (700+)` without intermediate steps; populated from S.R.O. 279(I)/2026 (`201–300: Rs 350/kW`, `301–400: Rs 400/kW`, `401–500: Rs 500/kW`, `501–700+: Rs 675/kW`).
4. **Duplicate keys in `SPEC.md §3`:** `plans[]`, `reminders[]`, and `users` are listed twice in `SPEC.md §3`; unified into clean unique properties in `AppStore`.

### 4. Build Status (`npm run build`)
- Command: `npm run build` (`tsc -b && vite build`)
- **Result: Exit 0** — built `dist/index.html`, `dist/assets/index-Cnx36aGR.css`, `dist/assets/index-BeKsUbUC.js` (273.79 kB) in 2.70s.

### 5. Remaining for Next Stages
- **Stage 2+:** Multi-language UI packs (Urdu Nastaliq + Roman, Punjabi Shahmukhi + Roman, English), full screens (Home, Upload + client-side image compression + Tesseract.js OCR + 14-digit reference lookup, Confirm numbers, Bill Result + Calculation Breakdown drawer + 6 parallel agents + Urdu Web Speech readout + WhatsApp card + ToU/Arrears/Minimum-bill/FCA cards, Mid-month Protected Guardian + meter-photo check-in, My Bills dashboard, Savings Plan + appliance finder, Solar 2026 net-billing sizer + load-shifting + battery ROI + vendor-quote checker, Ask the crew backed by `TRAINING-QA.md`, jsPDF Complaint letter + Complaint Tracker, Admin panel).


---

## Stage 2 — Core Screens: Home, Upload + OCR, Confirm, Bill Result, Ask the Crew (Completed)

### 1. What Was Built
- **Language System (`src/lib/i18n.ts`, `src/lib/lang/en.ts`, `src/lib/lang/ro.ts`, `src/lib/lang/ur.ts`, `src/lib/LanguageContext.tsx`):**
  - Full UI string packs for Urdu (Nastaliq, RTL, `Noto Nastaliq Urdu` font), Roman Urdu, and English, persisted in `localStorage`.
  - Modular pack registry ready for Punjabi (`pa`, `pa-ro`) in Stage 3; persistent switcher in `Navbar.tsx` across every route.
- **Browser OCR & Image Compression (`src/lib/ocr.ts`):**
  - Client-side canvas compression (`max 1600px`, contrast/grayscale normalization) before `tesseract.js` runs completely in-browser.
  - Deterministic field parser (`parseOcrText`) for 14-digit reference number, previous/present readings, units, sanctioned load kW, due date, billing days, arrears, `"E"` estimated flag, and ToU flag.
- **Parallel 6-Agent Crew (`src/lib/agents.ts`):**
  - `runAgentCrewParallel` runs Reader, Explainer, Detective, Planner, Solar, and Reminder in parallel (`Promise.all`) over deterministic `calculateBill()` figures.
  - `diagnoseBill` computes counterfactual rupee impacts directly from `calculateBill()` for slab jumps, lost protected status, 200-unit cliff, >30-day billing cycles, estimated reading (`"E"`), arrears, and non-filer 7.5% income tax.
- **Complaint Routing & PDF (`src/lib/complaints.ts`):**
  - `routeComplaintFromReference` auto-selects channel (`CCMS` / `118`) and subdivision code from the 14-digit reference number, provides 4-step escalation ladder (`118 -> SDO -> XEN/QACCMS@PITC.COM.PK -> NEPRA 051-9207200`), and 4-item evidence checklist.
  - `generateComplaintPdf` generates & downloads a jsPDF dispute letter; `logComplaintToStore` logs the complaint in `store.complaints`.
- **Deterministic Training Knowledge Base (`src/lib/knowledge.ts`):**
  - Loaded all 44 Q&As (`Q1`–`Q44`) + 6 WAPDA call scenarios (`S1`–`S6`) verbatim from `TRAINING-QA.md` with word-boundary/synonym matching and honest fallback (`"Is sawal ka jawab mere paas nahi — 118 par poochhein ya bill ki photo dobara check karein"`).
- **Screens & Routing (`src/App.tsx`, `src/components/Navbar.tsx`, `src/pages/*`, `src/index.css`):**
  - `/` (`HomePage.tsx`): Amber + deep green + teal hero, SVG circle lightning logo, verified Unsplash photos (`200 OK`), 3-step how-it-works, today's tip & announcements from store.
  - `/upload` (`UploadPage.tsx`): Privacy banner + consent checkbox, Photo/Camera OCR (`capture="environment"`), 14-digit official LESCO lookup (`https://bill.pitc.com.pk/lescobill`, new tab, no scraping), and 3 seeded sample bills.
  - `/confirm` (`ConfirmPage.tsx`): Editable confirm form showing `"OCR ne parha"` vs `"Aap ne likha"`, manual entry path, and OCR misread feedback logging.
  - `/result/:id` (`ResultPage.tsx`): Animated money-bars, audit-first Calculation Breakdown drawer, Detective verdict, 6 parallel agent cards, Slab Meter + `cliffWarning`, current-month FCA stamp, conditional ToU/Minimum-Bill/Arrears-Qist cards, Web Speech API readout (`ur-IN` / fallback without claiming `ur-PK`), WhatsApp diagnosis share, and conditional Complaint PDF button.
  - `/ask` (`AskPage.tsx`): Free-text Q&A + quick chips + 6 WAPDA scenarios + full 44-Q&A browser.

### 2. Image URL Verification (`curl -I`)
- All 3 Unsplash URLs verified `HTTP/1.1 200 OK` (no broken images, none needed replacement):
  - `https://images.unsplash.com/photo-1655300283247-6b1924b1d152?auto=format&fit=crop&w=900&q=80` (rooftop solar)
  - `https://images.unsplash.com/photo-1605688688509-2d0af3946fc5?auto=format&fit=crop&w=900&q=80` (electric meter)
  - `https://images.unsplash.com/photo-1770567764570-ebe9b5d0c02b?auto=format&fit=crop&w=900&q=80` (solar house)

### 3. Test & Build Results
- **`npm test` (`vitest run`):** **3 test files passed, 16 tests passed** (0 failed, 0 skipped):
  - `src/lib/store.test.ts`: 2 passed
  - `src/lib/tariff.test.ts`: 9 passed
  - `src/lib/stage2.test.ts`: 5 passed (Detective causes, parallel 6 agents, slab meter, complaint routing, OCR parser, 44 Q&As + 6 scenarios + unknown fallback)
- **`npm run build` (`tsc -b && vite build`):** **Exit 0** — built `dist/index.html` (0.93 kB), `dist/assets/index-DqzJ2okv.css` (17.72 kB), and JS chunks in 9.55s.

### 4. Remaining for Stage 3+
- Punjabi (`pa` Shahmukhi + `pa-ro` Roman) language packs.
- Remaining user screens: Mid-month check + meter-photo check-in (`/midmonth`), My Bills dashboard + history chart (`/bills`), Savings Plan tracker + streaks (`/plan`), Solar 2026 simulator + load-shifting + battery vs grid-tied ROI + vendor-quote checker (`/solar`), Complaint Tracker (`/complaints`), and Admin Panel (`/admin`).


---

## Stage 3 — Remaining Screens + Admin Panel + Punjabi + Loop System + PWA (Completed)

### 1. What Was Built
- **Punjabi Language Packs (`src/lib/lang/pa.ts`, `src/lib/lang/paRo.ts`, `src/lib/i18n.ts`, `src/lib/LanguageContext.tsx`, `src/lib/agents.ts`):**
  - Full UI + agent outputs in Punjabi Shahmukhi (RTL, Noto Nastaliq Urdu font stack) and Roman Punjabi (LTR).
  - Switcher in `Navbar.tsx` offers all 5 launch languages (`اردو`, `Roman`, `پنجابی`, `Punjabi`, `English`) plus disabled `"coming soon"` chips for Phase-2 languages (`Saraiki`, `Sindhi`, `Pashto`, `Balochi`).
- **New Screens & Routes (`src/App.tsx`):**
  - `/guardian` (`src/pages/GuardianPage.tsx`): Mid-month meter reading check + physical meter photo local OCR, `unitsLeftToSlab` + `cliffWarning` (200/300/400), slab alert toggle stored in `reminders[]`, check-ins stored in `midmonth[]`.
  - `/bills` (`src/pages/BillsPage.tsx`): Checked bill history (`source: sample/upload/manual/reference`), month-on-month CSS/SVG bar chart, cumulative rupees saved vs unprotected counterfactual, streak counter, and "re-check next month" nudge.
  - `/plan/:billId` & `/plan` (`src/pages/PlanPage.tsx`): Unit target, live appliance cost finder (AC, fridge, fan, motor, iron, TV — watts → units/hr → Rs/month at current tariff rate), plan vs actual CSS chart, and monthly check-in streak tracker.
  - `/solar` (`src/pages/SolarPage.tsx`, `src/lib/solar.ts`): 2026 NEPRA net-billing (`S.R.O. 251(I)/2026`) sizing (1 kW ≈ 120–150 units/mo, export ~Rs 11 vs import Rs 37–55), Battery vs Grid-Tied ROI comparison, Daytime Load-Shifting Planner, Vendor-Quote Checker, and Installer Checklist — all clearly labelled estimates.
  - `/complaints` (`src/pages/ComplaintsPage.tsx`): Complaint Tracker with editable status & escalation stage (`118 -> SDO -> XEN -> NEPRA 051-9207200`, `QACCMS@PITC.COM.PK`) and Q39 escalation-ladder empty state.
  - `/invite` (`src/pages/InvitePage.tsx`): Growth loop with user referral code, friend-code redemption (`redeemReferralCode` unlocking `proUnlocked = true` as a transparent local demo), due-date reminders, and streak counter.
  - `/admin` (`src/pages/AdminPage.tsx`): First-run setup (`gshan0909ali@gmail.com` pre-filled, min 12-char password stored only as SHA-256 hash), login with 5-attempt / 15-minute lockout, change password + logout, live Tariff Editor with 300-unit before/after preview + Reset to NEPRA defaults, Sample Bills Manager, Tips Library, Announcements, real Analytics counters (`billsChecked`, `plansMade`, `lettersGenerated`, `solarQuotes`, `topQuestions`), and OCR Feedback Inbox with one-click Mark Fixed.
- **PWA, Performance & Accessibility:**
  - `public/manifest.json` + `public/sw.js` offline service worker registered in `src/main.tsx` + Home screen `"Install as app (PWA)"` + `"Chat on the website"` branches.
  - Lazy-loaded `src/lib/ocr.ts` (`tesseract.js`) via dynamic `import('../lib/ocr')` in `UploadPage.tsx` and `GuardianPage.tsx` (split into `ocr-*.js` chunk).
  - `"A+ Big Text"` accessibility toggle in `Navbar.tsx`, ≥44px touch targets, no captcha anywhere, and persistent disclaimer footer on every screen.

### 2. Test & Build Results
- **`npm test` (`vitest run`):** **4 test files passed, 21 tests passed** (0 failed, 0 skipped):
  - `src/lib/tariff.test.ts`: 9 passed
  - `src/lib/store.test.ts`: 2 passed
  - `src/lib/stage2.test.ts`: 5 passed
  - `src/lib/stage3.test.ts`: 5 passed (Guardian units-left/cliff math, Solar 2026 sizing & vendor-quote check, Admin live tariff edit recalculation, Referral Pro unlock, Punjabi packs & agent outputs)
- **`npm run build` (`tsc -b && vite build`):** **Exit 0** — built `dist/index.html` (0.98 kB), `dist/assets/index-D5BcHQJV.css` (20.36 kB), code-split `dist/assets/ocr-CNDBjw59.js` (18.10 kB), and bundle chunks in 24.11s.
- **Secrets check:** Zero hardcoded passwords or API keys in `src/`.

### 3. Remaining for Stage 4
- Full end-to-end verification pass (Mayank Shah 85-check audit + SPEC §7 verification checklist + line-by-line code quality review + Vercel deployment readiness).


---

## Stage 4 — PDF OCR + Bundle Splitting + Code-Quality Pass + 85-Check Audit + README (Completed)

### 1. Changes File by File
- **`package.json` & `package-lock.json`:** Added `pdfjs-dist` for client-side PDF Page 1 rendering.
- **`.gitignore`:** Created to exclude `node_modules/`, `dist/`, `.env*`, `*.local`, `AUDIT.md`, `.DS_Store`.
- **`src/lib/ocr.ts`:**
  - Added `isPdfFile`, `isSupportedBillFile`, and `renderPdfFirstPageToDataUrl` (lazy-loads `pdfjs-dist` + `pdf.worker.min.mjs?url`, renders Page 1 to canvas ≤1600px JPEG, notes multi-page count via `pdfNote`) and wired it into `extractBillFromImage`.
- **`src/pages/ConfirmPage.tsx`:** Displays `ocr.pdfNote` alongside OCR confidence when scanning a PDF.
- **`src/lib/complaints.ts` & `src/pages/ResultPage.tsx`:**
  - Switched `jspdf` to dynamic `import('jspdf')` inside async `generateComplaintPdf`, removing `jsPDF` and `html2canvas` from the initial bundle.
  - Replaced hardcoded `Rs 75 / Rs 150` text in `ResultPage.tsx` minimum-bill note with `store.tariff.minimumBill.singlePhase` / `threePhase`.
- **`src/App.tsx`:** Converted all 11 secondary routes to `React.lazy()` + `Suspense` fallback so Home loads without pulling secondary route bundles.
- **`src/pages/HomePage.tsx`:** Replaced hardcoded 200-unit cliff figure (`Rs 3,916 -> Rs 9,714`) with live `calculateBill()` calls against `store.tariff`.
- **`src/lib/i18n.ts`:** Removed unused `SupportedLanguage` type alias.
- **`src/pages/AdminPage.tsx`:** Replaced raw `JSON.stringify(monthlyUsage)` with clean formatted month-by-month breakdown.
- **`src/pages/BillsPage.tsx`:** Added `"Clear All My Local Data"` button calling `resetStore()` to satisfy user data deletion (Audit check 12.3).
- **`src/index.css`:** Bumped `.bb-lang-btn` touch target to `min-height: 44px`, made `.bb-header` static on mobile `<768px` (sticky on `≥768px` only) to preserve small-screen viewport height, and made `.bb-fca-stamp` flex-wrap cleanly at 360px.
- **`SECURITY-AUDIT.md`:** Full Mayank Shah 85-check pre-launch security audit (67 code checks + 18 human checks).
- **`README.md`:** Submission-ready documentation (gap, 6-agent crew, 60-second demo, deterministic math rule, languages, Vercel static deploy, admin setup, honest limits).
- **`src/lib/stage4.test.ts`:** Unit tests verifying PDF upload acceptance (`isPdfFile`, `isSupportedBillFile`) and async `generateComplaintPdf`.

### 2. Security Audit Summary (`SECURITY-AUDIT.md`)
- **Code Checks (67):** **25 PASS · 0 FAIL · 40 N/A (client-only static architecture) · 2 CAN'T VERIFY** (`9.1` `npm audit` blocked by sandbox proxy HTTP 403; `10.1` Vercel response headers pending deploy).
- **Human Checks (18):** **4 PASS · 9 N/A · 5 Pending user/deploy verification** (`H3`, `H4`, `H13`, `H14`, `H15`).
- Fixes applied during audit: created `.gitignore` (`1.2`), added `"Clear All My Local Data"` (`12.3`).

### 3. Test & Build Results
- **`npm test` (`vitest run`):** **5 test files passed, 23 tests passed** (0 failed, 0 skipped):
  - `src/lib/tariff.test.ts`: 9 passed
  - `src/lib/store.test.ts`: 2 passed
  - `src/lib/stage2.test.ts`: 5 passed
  - `src/lib/stage3.test.ts`: 5 passed
  - `src/lib/stage4.test.ts`: 2 passed
- **`npm run build` (`tsc -b && vite build`):** **Exit 0**
  - Initial entry bundle `dist/assets/index-Dj76x5XX.js`: **325.59 kB** (`102.87 kB` gzip — dropped from `856.57 kB`)
  - Lazy chunks: `jspdf.es.min` (`388.54 kB`), `html2canvas.esm` (`202.38 kB`), `ocr` (`19.43 kB`), `pdf` (`501.34 kB`, loaded only on PDF upload), `pdf.worker.min.mjs` (`1,271.92 kB`), plus per-page route chunks (`3.58–37.25 kB`).

### 4. Remaining Before Submission
- Run `npm audit` on an unrestricted network connection (`9.1`).
- Push to public GitHub repo (`H3`), deploy `dist/` to Vercel & verify response headers (`10.1`), complete live-browser click-through recording across 360/390/768/1024px, record 2-minute Urdu demo video, and submit on `gdg.community.dev/gdg-live-pakistan/` before Fri Dec 4, 11:59 PM PKT.


---

## Stage 5 — External-Review Fix Pass + Grounded Corrections (Completed)

### 1. Grounded Tariff & Spec Corrections (Verified Live, Dec 3)
- **Lifeline 51–100 kept at Rs 7.74/unit** (confirmed across 7+ sources; rejected external reviewer's incorrect Rs 8.13).
- **Debt / FC Surcharge kept category-dependent** (`Rs 3.23/unit` unprotected, `Rs 0.43/unit` protected, `Rs 0` lifeline — confirmed by UrduPoint Nov 24 2026, qaaf.com.pk, InsightPakistan) with full citation added in `src/lib/tariffTable.ts`.
- **Fixed charges confirmed as implemented** (`0` lifeline; `200/300` protected; `275/300/350/400/500/675/675/675` unprotected — pakera S.R.O. 279(I)/2026 table; rejected reviewer's incorrect 450/1,000 list).
- **Fixed Real Bug — Lifeline FCA & QTA Exemption:** Lifeline consumers pay zero FCA, zero QTA, zero debt surcharge, and zero fixed charge (confirmed by pakera lifeline page, FESCO estimator, qaaf). Updated totals: Lifeline 100 units = **Rs 913** (`774 + 18% GST`), Lifeline 50 = **Rs 233** (`197.50 + 18% GST`), Lifeline 0 = **Rs 89** (`75 min bill + 18% GST`).
- **Fixed Real Bug — ToU Billing Branch (`sanctionedLoadKw >= 5`):** Added `peakUnits`, `offPeakUnits`, `mdiKw` inputs in `calculateBill()`. Peak Rs 46.85 + Off-Peak Rs 34.53, fixed charge `Rs 675 × max(0.5 × loadKw, mdiKw)`, FCA/QTA/debt (`3.23`)/GST as unprotected; Protected & Lifeline forced to Unprotected/ToU at `>= 5 kW`. Blended estimate warning shown if peak/off-peak split is omitted.
- **Kept Nov 2026 Defaults + Added Tariff-as-of Banner:** Proposed Dec 2026 rates (flat FFCA Rs 3.04 + QTA Rs 1.34, NEPRA hearing Dec 2) are NOT yet notified; added live tariff-as-of banner on Home & Result reading from `store.tariff`.

### 2. All Stage 5 Fixes Implemented
1. ToU `>= 5 kW` billing branch + Confirm peak/off-peak/MDI inputs + blended estimate warning (`src/lib/tariff.ts`, `ConfirmPage.tsx`, `ResultPage.tsx`).
2. Lifeline FCA=0 & QTA=0 + UI eligibility note (`src/lib/tariff.ts`, `ConfirmPage.tsx`, `ResultPage.tsx`).
3. Strengthened Debt/FC Surcharge citation (`src/lib/tariffTable.ts`, `ResultPage.tsx`).
4. Updated `/home/hatch/workspace/projects/gdg-buildathon-2/SPEC.md` §3 & §7 benchmark figures to verified Nov 2026 engine values (`300 -> 14,296`, `301 -> 15,594`, `200 prot -> 3,916`, `201 unprot -> 9,714`).
5. Explicit 2-decimal amounts + `"Rounding (Nearest Rupee)"` line in Calculation Breakdown drawer so component lines sum exactly to `total` (`src/lib/tariff.ts`, `ResultPage.tsx`).
6. Shareable `#/r/<base64url>` result route (`src/lib/share.ts`, `src/App.tsx`, `ResultPage.tsx`) + Export/Import Bills JSON on `/bills` (`src/lib/store.ts`, `BillsPage.tsx`).
7. Downloaded all 3 Unsplash photos locally into `public/images/` (`solar-home.jpg` 197 KB, `electric-meter.jpg` 164 KB, `sunny-rooftop.jpg` 130 KB — all verified real JPEGs) and removed all hotlinked external image URLs (`HomePage.tsx`).
8. Made 4-field Manual Entry (`units`, `printedTotal`, `referenceNumber`, `sanctionedLoadKw`) the primary Upload path (`UploadPage.tsx`) and added per-field OCR confidence badges (`src/lib/ocr.ts`, `ConfirmPage.tsx`).
9. Deepened Detective checks (`src/lib/agents.ts`): printed-vs-computed total mismatch (`> Rs 5`), reading inversion (`presentReading < prevReading`), and 6-month outlier spike (`> 1.5x` mean).
10. Renamed `/admin` header to `"Local settings (admin)"` with plain localStorage disclosure (`AdminPage.tsx`, `README.md`).
11. Honest deterministic agent role labels across `ResultPage.tsx`, `HomePage.tsx`, and `README.md`.
12. Added 11-DISCO selector (`LESCO` default + `IESCO`, `FESCO`, `GEPCO`, `MEPCO`, `PESCO`, `HESCO`, `SEPCO`, `QESCO`, `TESCO`, `K-Electric`) on Upload & Confirm (`src/lib/store.ts`, `UploadPage.tsx`, `ConfirmPage.tsx`).
13. Added live `Tariff as of` banner on Home & Result (`HomePage.tsx`, `ResultPage.tsx`).
14. Applied `font-variant-numeric: tabular-nums` to all money figures (`src/index.css`).
15. Grep sweep removed remaining stale `Rs 1,313` copy in `AskPage.tsx` quick chip.

### 3. Test & Build Results
- **`npm test` (`vitest run`):** **6 test files passed, 27 tests passed** (0 failed, 0 skipped):
  - `src/lib/tariff.test.ts`: 10 passed (includes new 6 kW ToU test, `>= 5 kW` non-protected test, Lifeline 50/100/0 tests, rounding reconciliation test)
  - `src/lib/store.test.ts`: 2 passed
  - `src/lib/stage2.test.ts`: 5 passed
  - `src/lib/stage3.test.ts`: 5 passed
  - `src/lib/stage4.test.ts`: 2 passed
  - `src/lib/stage5.test.ts`: 3 passed (printed mismatch, reading inversion, 6-month spike, `#/r/` share token, Export/Import JSON)
- **`npm run build` (`tsc -b && vite build`):** **Exit 0** (8.58s) — main bundle `dist/assets/index-CksV3W99.js`: **330.01 kB** (`104.38 kB` gzip).

### 4. Open Decision (Architecture)
- **No live LLM model call in v1:** By design, v1 is 100% keyless and static (all rupee math is deterministic code in `src/lib/tariff.ts`, and all narration/Q&A uses deterministic templates + `TRAINING-QA.md`). Adding live generative Urdu narration later is an open product decision requiring a server-side Gemini API key + serverless endpoint (never client-side).


---

## Stage 6 — GPT-Review Fix Pass + Grounded Corrections (Completed)

### 1. Grounded Facts Enforced
- **Slab rates unchanged** (`S.R.O. 279(I)/2026`, Feb 2026: Rs 47.20 top, Rs 36.46 for 301–400, etc.).
- **Solar export credit updated to Rs 8.13/unit** (`NEPRA S.R.O. 1501(I)/2026`, Prosumer Regulations 2026 reg. 14; press quoted Rs 10–11) across `src/lib/solar.ts`, `src/lib/agents.ts`, `src/pages/SolarPage.tsx`, `src/pages/ResultPage.tsx`, `src/lib/knowledge.ts`, and `README.md`.
- **Debt surcharge** (`3.23 / 0.43 / 0`), **Duty** (`0` Punjab DISCOs / `1.5%` K-Electric), **PTV removed**, **GST 18%**, **Minimum bill 75/150** all confirmed and enforced.

### 2. All 16 Stage 6 Fixes Implemented
1. **Eligibility gates (`src/lib/tariff.ts`, `ConfirmPage.tsx`, `ResultPage.tsx`):** Lifeline requires `single-phase`, `sanctionedLoadKw <= 1`, `units <= 100`, non-ToU, and `12m history <= 100` (demotes to `protected`/`unprotected` with `eligibilityNote` — verified 90u 3-phase 2 kW = **Rs 1,944** protected). Protected requires non-ToU, `sanctionedLoadKw < 5`, `units <= 200`, and 6-month `<= 200` history.
2. **`isFiler` default `false`:** Safe non-filer default in `calculateBill()`; explicit required radio choice on `ConfirmPage.tsx`; filer status displayed on `ResultPage.tsx`; seeded samples set `isFiler: true` explicitly.
3. **Tariff versioning & adjustment expiry:** Added `version`, `fca.validFrom/validTo`, `qta.validFrom/validTo` in `src/lib/tariffTable.ts` + `billMonth` input returning `adjustmentWarnings[]` on Home & Result without silently dropping table rates.
4. **All slab cliffs:** `cliffWarning()` now covers `100, 200, 300, 400, 500, 600, 700` plus the 200-protected cliff.
5. **`/sources` page (`src/pages/SourcesPage.tsx`):** Lists all 7 verified regulatory/reference URLs with what each proves and `Last checked: 2026-12-03`, linked from Footer & Result Breakdown drawer.
6. **"What changed since last month" card (`ResultPage.tsx`):** Displays units delta, FCA delta, total delta, and one-line cause when a prior bill exists.
7. **K-Electric DISCO support (`src/lib/tariff.ts`):** Selecting `K-Electric` applies `1.5%` electricity duty on `(energy + FCA + QTA)` and labels the debt surcharge line `"PHL (Debt Servicing Surcharge)"`.
8. **Late Payment Surcharge (`latePaymentSurcharge` in `src/lib/tariff.ts`, `ResultPage.tsx`):** `5%` within 3 days after due date / `10%` after 3 days on `taxableSubtotal` (excluding taxes/duties); displayed when past due date and on Arrears/Qist helper.
9. **`.ics` calendar export (`src/lib/ics.ts`):** `"Download reminder (.ics)"` button on `ResultPage.tsx` and `InvitePage.tsx`.
10. **Solar Rs 8.13 + Worked 5 kW example (`SolarPage.tsx`):** Added worked 5 kW example under `S.R.O. 251(I)/2026` plus 5-year contract, sanctioned-load cap, and pre-9 Feb 2026 legacy agreement notes.
11. **Admin removed from Navbar (`Navbar.tsx`, `App.tsx`):** `/admin` remains reachable by direct URL only.
12. **Claims-to-route verification sheet & Bill Accuracy section (`README.md`).**
13. **`ACCESSIBILITY.md`:** Verified code-level checklist + `:focus-visible` outlines + pending post-deploy Lighthouse/axe/keyboard checks.
14. **Serverless model wiring (`api/explain.ts`, `src/lib/explainClient.ts`, `vercel.json`, `ResultPage.tsx`):** Keyless fallback (`"AI narration not configured — template explanation shown"`), collapsible `"Agent trace"` panel, security headers in `vercel.json`.
15. **PITC reference-number relabel (`UploadPage.tsx`):** `"Open official bill (PITC)"`, `"Copy reference number"`, and `"Bill dekh liya? Numbers yahan likhein"` prefilling quick manual entry.
16. **Accuracy harness skeleton (`src/lib/fixtures/README.md`, `src/lib/fixtures/accuracy.test.ts`):** Passes with 0 fabricated fixtures (`import.meta.glob`).

### 3. Test & Build Results
- **`npm test` (`vitest run`):** **8 test files passed, 32 tests passed** (0 failed, 0 skipped).
- **`npm run build` (`tsc -b && vite build`):** **Exit 0** (8.09s) — main bundle `dist/assets/index-vQzxdKp8.js`: **333.32 kB** (`105.44 kB` gzip).
