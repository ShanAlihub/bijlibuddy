# ACCESSIBILITY.md — BijliBuddy Accessibility Checklist

**Target:** GDG Agents of Change (Best Accessibility track) — usable across low-end Androids, older family members, and Urdu/Punjabi/English readers.

## Verified in Code
- [x] **Semantic Interactive Controls:** Every clickable action uses native `<button type="button|submit">`, `<Link>`, `<NavLink>`, `<a href>`, `<input>`, or `<select>` (no clickable `<div>` or `<span>` handlers).
- [x] **Visible Focus Indicator:** Global `:focus-visible` outline (`3px solid #f59e0b`, `outline-offset: 2px`) in `src/index.css`, plus `2px solid var(--teal)` on focused `.bb-input` fields.
- [x] **Touch Targets ≥ 44px:** `.bb-btn` (`min-height: 46px`), `.bb-nav-link` (`min-height: 44px`), `.bb-tab-btn` (`min-height: 46px`), `.bb-lang-btn` (`min-height: 44px`), `.bb-a11y-btn` (`min-height: 44px`), `.bb-checkbox-row` (`min-height: 44px`), `.bb-chip-btn` (`min-height: 44px`), `.bb-input` (`min-height: 46px`).
- [x] **Urdu & Punjabi RTL + Nastaliq Font Stack:** `LanguageContext.tsx` sets `document.documentElement.dir = 'rtl'` and `lang = 'ur'` for Urdu (`ur`) and Punjabi Shahmukhi (`pa`), and `dir = 'ltr'` for Roman Urdu (`ro`), Roman Punjabi (`pa-ro`), and English (`en`). `index.html` loads `Noto Nastaliq Urdu` with `line-height: 2.05` and fallback `'Plus Jakarta Sans', serif`.
- [x] **Big Text Mode (`A+`):** Persistent `A+ Big Text` toggle in `Navbar.tsx` adds `.bb-big-text` (`18.5px` base) on `<html>`.
- [x] **Image Alt Text:** Every photo in `HomePage.tsx` has descriptive `alt` text; decorative emojis/SVG logos use `aria-hidden="true"`.
- [x] **Colour Contrast Pairs (Verified in `src/index.css`):**
  - Primary dark text `#0f2419` on `#ffffff` / `#f4faf6`
  - Primary CTA `#ffffff` on `#0f5132` (deep green)
  - Amber CTA `#1f1400` on `#f59e0b` (high-contrast dark ink on amber)
  - Result Hero `#ffffff` / `#fde047` on `#093822`–`#0d9488`
- [x] **Voice Readout Graceful Fallback:** `ResultPage.tsx` checks `speechSynthesis.getVoices()` at runtime (`ur-IN` / `en`, never claiming `ur-PK`) and renders a readable text block if voices are unavailable.
- [x] **Zero CAPTCHAs & Offline-First:** No CAPTCHA on any screen; `manifest.json` + `sw.js` + `localStorage` keep the calculator functional offline.

## Post-Deploy Manual Checks (Pending Live Vercel URL)
- [ ] Run **axe DevTools** and **Google Lighthouse** (Accessibility + Performance) against the live Vercel URL. *(No Lighthouse score is claimed until measured on the live deployment.)*
- [ ] Complete a **keyboard-only navigation pass** (`Tab` / `Shift+Tab` / `Enter` / `Space`) across `/upload` → `/confirm` → `/result/:id`.
- [ ] Verify screenshots and zero horizontal overflow on live mobile/desktop viewports (`360px`, `768px`, `1280px`) with Urdu Nastaliq (`ur`) and English (`en`) active.
