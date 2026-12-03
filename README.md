# BijliBuddy — Apna Bijli Bill Agent

> **Bill samjho, bill ghatao.**  
> Built with **Google Antigravity** for the **GDG Agents of Change Buildathon** (Pakistan).

BijliBuddy helps Pakistani households (LESCO-first, plus all 11 national DISCOs including K-Electric under NEPRA residential tariff) understand, audit, and reduce their monthly electricity bill — **every month**, not just as a one-off calculator.

---

## Why BijliBuddy? (The Monthly Loop Gap)

Existing calculators and bill checkers are one-off static forms — many still show stale charges removed in July 2025 (Punjab electricity duty or PTV fee) and outdated FCA rates. BijliBuddy solves the **monthly management loop**:
1. **Quick 4-field manual check + local OCR** (photo/PDF Page 1 OCR via `tesseract.js` + `pdfjs-dist`, PITC portal link, or 3 seeded sample bills) — zero server uploads.
2. **Audit every rupee deterministically** under **NEPRA S.R.O. 279(I)/2026** (never LLM-invented math).
3. **Run 6 parallel specialist agents** to explain charges, diagnose jumps, guard the 200-unit protected cliff mid-month, plan appliance savings, size 2026 net-billing solar honestly, and track disputes & reminders month after month.

---

## The 6-Agent Crew (Deterministic Architecture)

> **Deterministic crew — every rupee comes from code, the words come from templates; v1 makes no live model call unless `GEMINI_API_KEY` is configured on Vercel.**

After the deterministic tariff engine (`src/lib/tariff.ts`) computes every rupee, six visible agents run in parallel (`src/lib/agents.ts`):
1. **Reader Agent** (*OCR + validation*) — Extracts units, readings, reference number, load, and flags from bill photos or PDF Page 1 (with `"OCR ne parha"` + per-field confidence vs `"Aap ne likha"` human confirmation).
2. **Explainer Agent** (*template narration / optional serverless Urdu narration*) — Line-by-line plain explanations + animated *"Where your money goes"* breakdown + audit-first Calculation Breakdown drawer (2-decimal amounts + explicit `Rounding` line).
3. **Detective Agent** (*rules*) — Diagnoses *why* the bill jumped (200-unit protected cliff, slab re-pricing, `"E"` estimated reading, >30-day cycle, printed vs computed total mismatch, reading inversion, 6-month outlier spike, arrears, non-filer 7.5% s.235 tax).
4. **Planner Agent** (*arithmetic*) — Sets a concrete unit target (≤200 or next slab down) and computes appliance-wise monthly rupee costs from the live tariff table.
5. **Solar Agent** (*arithmetic*) — Sizes solar under **2026 NEPRA Net Billing (`S.R.O. 251(I)/2026`)**: export credit **Rs 8.13/unit** (`S.R.O. 1501(I)/2026`; press quoted Rs 10–11) vs import Rs 37–55/unit (5-year contract, capped at sanctioned load, optimised for self-consumption + hybrid batteries).
6. **Reminder / Complaint** (*template + PDF + .ics*) — Schedules due-date & mid-month meter-check alerts, exports `.ics` calendar files, and generates dispute PDFs with DISCO/CCMS routing.

---

## Claims-to-Route Verification Sheet

Every user-facing claim maps directly to a live route or module in this repository:

| Claim | Where It Lives / Route |
|---|---|
| 60-second sample bill demo (3 seeded bills) | `/upload?tab=sample` → `/result/:id` |
| Quick 4-field manual check + 11-DISCO selector (incl. KE 1.5% duty + PHL) | `/upload` → `/confirm` → `/result/:id` |
| Client-side Photo & PDF Page 1 OCR (`tesseract.js` + `pdfjs-dist`) | `/upload` (Photo/PDF tab) → `/confirm` |
| Official PITC duplicate bill lookup + paste-back helper | `/upload` (14-Digit Ref tab) |
| Deterministic NEPRA tariff math, ToU ≥5 kW, Lifeline exemption, LPS | `src/lib/tariff.ts` → `/result/:id` |
| Audit-first Calculation Breakdown drawer + Rounding line + Sources | `/result/:id` + `/sources` |
| Model narration wiring (falls back honestly to templates without key) | `api/explain.ts` + `/result/:id` (*Agent trace*) |
| Shareable `#/r/<encoded>` URL + WhatsApp card | `/r/:encoded` + `/result/:id` |
| Mid-Month Protected Guardian + meter-photo check-in | `/guardian` |
| My Bills history + MoM chart + Export/Import JSON + Clear Local Data | `/bills` |
| Savings Plan + Appliance Cost Finder + Streak | `/plan/:billId` |
| Solar 2026 Net Billing (Rs 8.13 export, 5 kW worked example, Battery ROI, Quote checker) | `/solar` |
| Complaint PDF + Tracker (118 / CCMS / SDO / NEPRA) | `/result/:id` → `/complaints` |
| 44 verified Q&As + 6 WAPDA scenarios | `/ask` (`src/lib/knowledge.ts`) |
| 5 launch language variants (Urdu Nastaliq, Roman Urdu, Punjabi Shahmukhi, Roman Punjabi, English) | Persistent switcher in `Navbar.tsx` |
| Phase-2 languages (Saraiki, Sindhi, Pashto, Balochi) visibly disabled ("Soon") | Switcher strip in `Navbar.tsx` |
| Referral loop + `.ics` calendar reminder export | `/invite` + `/result/:id` |
| Offline PWA (`manifest.json` + `sw.js`) | `public/manifest.json` + `public/sw.js` |
| Local settings (admin) — first-run SHA-256 setup, live tariff editor | `/admin` (direct URL; not linked in nav) |

---

## Bill Accuracy

- **Real-bill fixtures:** `0` anonymised printed-bill fixtures collected so far (`src/lib/fixtures/`). Never fabricated.
- **Verified S.R.O. benchmarks:** The 4 headline cases (`300 unprotected = Rs 14,296`, `301 unprotected = Rs 15,594`, `200 protected = Rs 3,916`, `201 unprotected = Rs 9,714` at 1 kW, filer, Punjab DISCO), `90u 3-phase 2 kW = Rs 1,944`, `Lifeline 100u = Rs 913 / 50u = Rs 233`, and `6 kW ToU` are hand-verified and covered by unit tests in `src/lib/tariff.test.ts`.

---

## Deterministic Tariff Rule & Model Wiring

- **All rupee calculations** live in pure, unit-tested TypeScript (`src/lib/tariff.ts` + `src/lib/tariffTable.ts`).
- **Model wiring:** `api/explain.ts` is ready for optional server-side Urdu narration using `GEMINI_API_KEY`. **Live key is NOT configured** — add `GEMINI_API_KEY` in Vercel environment variables (e.g. a free-tier Google AI Studio key) to enable live narration. When unset, the app cleanly falls back to deterministic templates (`"AI narration not configured — template explanation shown"`).

---

## Run Locally & Deploy (Vercel Static + Serverless)

```bash
npm install
npm test        # runs Vitest unit tests (including src/lib/fixtures/accuracy.test.ts)
npm run build   # tsc -b && vite build -> outputs static dist/
```

**Vercel Deployment:** Uses `vercel.json` (`dist` static output, `/api/*` rewrite, and security headers: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`).

---

## Local Settings (Admin, `/admin`)

- **Admin lives at `/admin` (not linked in the nav)** — reachable by direct URL.
- Stored only in this browser (`localStorage`) — **this is device settings, not a security boundary**.
- On first visit (when no hash exists in `localStorage`), **Create Admin Account** appears with the email pre-filled (`gshan0909ali@gmail.com`, editable).
- Set a password (min 12 characters). Only its SHA-256 hash (`crypto.subtle.digest`) is stored locally — **no default password or credential exists anywhere in the repository**.

---

## Honest Limits & Disclaimers

- **Estimate — your DISCO bill is the final figure.** General education only, not legal or financial advice.
- **Adjustment validity:** Nov 2026 FCA (`Rs 2.3673`, `S.R.O. 2094(I)/2026`) and Sept–Nov 2026 QTA (`Rs 0.5194`, `S.R.O. 1501(I)/2026`) expire Nov 2026; December proposals (`flat FCA Rs 3.04 + QTA Rs 1.34`, NEPRA hearing Dec 2) are not yet notified — the app warns transparently when billing months exceed `validTo`.
- **OCR requires human confirmation:** Always verify `"OCR ne parha"` against `"Aap ne likha"` on `/confirm`.
- **Solar & appliance savings:** Clearly labelled **estimates**; users are advised to obtain 2–3 written installer quotes.

---

*Built for the **GDG Agents of Change Buildathon** (Submission deadline: Fri Dec 4, 2026).*
