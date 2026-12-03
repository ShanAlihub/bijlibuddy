# BijliBuddy mobile fixes — 2026-12-03 (owner review #4, voice upload-ac421caf)

Owner's mobile review: site looks good overall, but (1) hamburger menu never shows
on mobile, (2) the agent greeting bubble covers the screen with no close button,
(3) the agent must talk — live voice in + voice out, like talking to a brother.

## FIX 1 — Mobile menu (Navbar.tsx)

Root cause: the mobile drawer + backdrop were rendered INSIDE
`<header class="bb-header">`, and `.bb-header` has `backdrop-filter: blur(10px)`
(`src/index.css:145`, untouched), which makes the header the containing block for
`position: fixed` descendants — the drawer (`top: 0; bottom: 0`) resolved against
the 64px-tall header, so nothing visible appeared.

Change: `Navbar()` now returns a fragment — `<header>` plus the
`{mobileOpen && (<><div className="bb-drawer-backdrop" /><aside
className="bb-mobile-drawer" />…)}` block as SIBLINGS, drawer OUTSIDE the header.
Drawer content, links, language section and auth buttons are byte-identical.

Proof (src/components/Navbar.tsx):
- line 87–88: `return (` / `<>`
- line 209: `</header>` — header closes
- line 211: `{mobileOpen && (` — drawer starts AFTER the header, as a sibling
- `backdrop-filter: blur(10px)` still present at `src/index.css:145` (not removed)

## FIX 2 — Agent widget (AgentWidget.tsx + index.css)

- Auto-greeting bubble REMOVED entirely: `showBubble` state, the `useEffect` that
  showed it, and the `<button className="bb-agent-bubble">…</button>` JSX are all
  gone; the `.bb-agent-bubble` / `.bb-agent-bubble span` CSS rules are deleted too.
  Verified: `grep -rn "bb-agent-bubble|showBubble" src/ dist/` → 0 matches.
- The greeting still reaches the user INSIDE the chat panel: the auto-greet message
  (useAgentChat, `AGENT_AUTO_PROMPT`) still lands in chat history, and the
  empty-state "Assalam-o-Alaikum!…" message is unchanged.
- The floating action button is now the ONLY floating element (WhatsApp-style):
  click opens the panel, click again (or ×) closes it. FAB onClick is now just
  `setOpen((v) => !v)`.
- Mobile FAB is compact: `@media (max-width: 639px)` in `src/index.css` hides the
  "Agent" text label (`.bb-agent-fab-label { display: none; }`) and shrinks padding
  to `0.7rem`, making it a small round button.

## FIX 3 — Voice talk-to-talk (agentChat.tsx + AgentWidget.tsx + AgentPage.tsx)

Shared hook `useAgentChat` (used by both the widget and the `/agent` page), so
voice works in both places.

(a) Mic button in the input row (widget + /agent page):
`SpeechRecognition` / `webkitSpeechRecognition` when present; `lang: 'ur-PK'`,
retries once with `'en-US'` if the browser reports `language-not-supported`;
interim results stream into the input box; on final result the message is sent
as the user. `micSupported` / `listening` / `startListening` / `stopListening`
are exposed by the hook; the button is hidden entirely when unsupported.
Listening state shows as a red pulsing mic (`.bb-agent-mic.is-listening`).

(b) Voice on/off toggle: speaker button in the widget panel header
(`.bb-agent-voice-toggle`) and a toolbar toggle on the /agent page
(`.bb-agent-page-tools`); persisted in localStorage key `bb_agent_voice`,
default ON; turning it OFF stops any speech in progress. When ON, every NEW
agent reply is spoken automatically (inside `pushReply`).
Note: the timed auto-greeting message itself is NOT auto-spoken (it appears in
chat; the user can press "Suniye (voice)" on it) — only replies to the user
speak automatically, so the page never talks before the user interacts.

(c) `speak()` rewritten: cancels current speech first, picks the best available
voice — `lang` starting with `ur`, else `hi-IN`, else `en`/default; `rate = 1`;
falls back to `lang: 'ur-PK'` when no voice list is available yet. A
`voiceschanged` warm-up effect primes `getVoices()` on mount. The existing
per-message "Suniye (voice)" button still works unchanged.
Browsers without `speechSynthesis` / `SpeechRecognition` hide or disable the
voice controls and never crash (all access is feature-checked + try/catch).

New icons: `IconMic`, `IconVolume`, `IconVolumeOff` added to `Icons.tsx`
(Feather-style stroke, matching the existing set).

## FIX 4 — Real images (check only)

- `public/images/`: solar-home.jpg (202 KB), electric-meter.jpg (167 KB),
  sunny-rooftop.jpg (133 KB) — all present.
- Referenced by pages: `HomePage.tsx:136` → `./images/solar-home.jpg`;
  `BlogPage.tsx` → all three (`electric-meter.jpg`, `solar-home.jpg`,
  `sunny-rooftop.jpg`).
- Included in the build output: `dist/images/` holds all three files with the
  same sizes, and the built bundles reference them
  (`dist/assets/BlogPage-*.js` all three; `dist/assets/index-*.js` solar-home).
- Nothing changed, replaced or re-added — no image was broken.

## What was NOT changed

Colours, text content, routes, admin seed, tariff math, and every other feature
are untouched. No GitHub push and no deploy were done (parent handles those).

## Verification (2026-12-03, ~20:25 PKT)

- `npm test` → **44 passed (44)**, 0 failures, 9 test files.
- `npm run build` → exit 0 (`tsc -b && vite build`, built in 7.92s);
  `dist/` regenerated (44 files, incl. `dist/images/` + `_redirects`).
- Bundle check: `webkitSpeechRecognition`, `bb_agent_voice`, `bb-agent-mic`
  all present in `dist/assets/index-*.js`; `bb-agent-bubble` absent everywhere.
