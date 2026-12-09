# PakkaPlan design system: "Calm Confidence"

> Planning an event is stressful: money, dates, people, vendors. PakkaPlan's job is to make the user feel **in control within 30 seconds**. The interface is quiet, precise and premium, like a top-tier finance or productivity product, so that the one thing that *should* stand out does: **your plan is verified, and here is what to do today.**

This file is the single source of truth for the presentation layer. Tokens live in `public/css/tokens.css`, self-hosted font faces in `public/css/fonts.css`, the safe DOM helper in `public/js/dom.js`, the live run in `public/js/run/` and the plan in `public/js/result/`.

## 1. Product principles (UX first)

| # | Principle | What it means on screen |
|---|---|---|
| 1 | **One sentence in, one plan out** | A single composer row (event · date · guests · budget) and one primary button. No wizard, no sign-up, no settings page. Samples are one click. |
| 2 | **Feedback before you press anything** | As you type: "₹4,800 per guest · comfortably feasible" or "Too tight: needs at least ₹3,00,000". A date in the past is caught before submit. |
| 3 | **Honest progress, never a spinner** | The three agents work live in front of you: each shows what it is doing, how far it got, and when Devil's Advocate sends work back, exactly what and why. |
| 4 | **Answer "what do I do today?" first** | The result opens with the verdict, the countdown and the **next action** ("Book the venue · due 24 Dec"), not a wall of tables. Details are one scroll away. |
| 5 | **Proof, not promises** | Every correction is shown as a diff (− old / + new) with the round it was caught in. "12/12 checks" is clickable and lists every rule. |
| 6 | **Everything is editable, everything re-checks** | Change any amount, time or task inline; the 12 rules re-run instantly (no AI, under 50 ms) and offer a one-click fix. Undo is always there. |
| 7 | **No dead ends** | An impossible brief never just fails: it offers three concrete ways forward (raise budget / fewer guests / lighter menu), each a button. AI down? The built-in planner still delivers a verified plan, and says so. |
| 8 | **Take it with you** | Add to calendar (.ics), share as text (WhatsApp-ready), export, print. The plan is yours, nothing stored on our servers. |

## 2. Identity

| Layer | How it shows up |
|---|---|
| **Product layer (95%)** | **Inter** for UI and body, **Inter Tight** (700–800, `-0.04em`) for headlines and numbers. Warm-neutral surfaces, 1 px hairlines, soft layered shadows, 12–20 px radii. Calm, dense where it matters, generous everywhere else. |
| **Accent layer (one moment per screen)** | **Instrument Serif italic** for exactly one emotional word, the promise: "Get it *pakka.*" Used in the hero and the verdict only, never in UI controls. |
| **Evidence layer** | **JetBrains Mono** for things that are *facts*: amounts in edit fields, task IDs (`T1`), timings (`19.4 s`), token counts, diffs, rule IDs. When something is mono, it is measured, not written. |
| **Agent identity** | Each agent owns one colour and one monogram tile: **Mastermind = indigo `M`**, **Workhorse = cyan `W`**, **Devil's Advocate = rose `D`**. The colour follows the agent everywhere (pipeline, log, diffs, audit trail), so users learn "rose = something was challenged". |
| **Verification** | **Emerald** is reserved for *verified* states: the score bar, "Plan verified", passed rules, the logo tick. Earned, never decorative. |
| **Event-day warmth** | **Marigold gold** marks time-sensitive and celebratory things only: the next action, the event-day marker, what-if results. |

Deliberately avoided: purple-to-blue AI gradients, glassmorphism, neon glows, emoji UI, stock party photos, confetti on every click, "magic ✨" language. AI status is a plain pill: `● Gemini live · Groq standby` / `● Offline · built-in planner`.

## 3. Colour

All colours are CSS custom properties written with `light-dark()`. They follow `prefers-color-scheme` unless `<html data-theme="light|dark">` overrides (the toggle persists in `localStorage`).

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F7F7F4` warm paper | `#0A0B0D` | Page |
| `--surface` | `#FFFFFF` | `#131418` | Cards, composer, inputs |
| `--surface-2` | `#F1F1EC` | `#1A1C21` | Wells, hovered rows, tracks |
| `--line` / `--line-strong` | `#E6E5DF` / `#D4D3CB` | `#26282E` / `#34373E` | Hairlines, dividers (decorative) |
| `--ink` | `#0E0F12` | `#F3F3EF` | Text, primary button |
| `--ink-2` | `#4A4C55` | `#A9ABB3` | Secondary text |
| `--ink-3` | `#6B6D76` | `#8A8D96` | Labels, captions, meta (≥ 4.5:1) |
| `--brand` / `--brand-ink` / `--brand-soft` | `#0A7A55` / `#065F43` / `#E7F5EF` | `#34D399` / `#6EE7B7` / `#0E2A21` | Verified, focus ring, logo |
| `--mm` / `--mm-soft` | `#4F46E5` / `#EEF0FF` | `#A5B4FC` / `#1D1F3D` | Mastermind |
| `--wh` / `--wh-soft` | `#0E7490` / `#E6F6FA` | `#67E8F9` / `#0F2930` | Workhorse |
| `--da` / `--da-soft` | `#BE123C` / `#FDEDF1` | `#FDA4AF` / `#341820` | Devil's Advocate, errors, removed lines |
| `--gold` / `--gold-ink` / `--gold-soft` | `#B7791F` / `#7A4E00` / `#FBF3E4` | `#F5C26B` / `#F5C26B` / `#2A2213` | Next action, event day (`--gold` for fills only, `--gold-ink` for text) |

**Rules**
- Colour is never the only signal: every state pairs colour with a symbol and words (`✓ Plan verified`, `✗ No buffer before dinner`, `− / +` in diffs, `⚠` on budget gaps).
- Soft tints (`*-soft`) are backgrounds; their matching strong colour is the text on them, and every pair clears 4.5:1.
- Verified by `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`): **0 violations in light and dark, at 1280 px and 375 px** on the approved preview. The same matrix runs in CI against the real app.

## 4. Typography

All families are open-licence (SIL OFL) and **self-hosted** as subset woff2 in `public/fonts/`, so the CSP stays `font-src 'self'` and no request ever leaves our origin. Budget ≈ 240 KB; `font-display: swap`; Inter and Inter Tight preloaded.

| Role | Family | Size / weight | Notes |
|---|---|---|---|
| Hero | Inter Tight | `clamp(2.6rem, 6vw, 4.6rem)` / 800 | `-0.045em`, max 15ch, balanced wrap |
| Accent word | Instrument Serif italic | 1.08em of its line | One per screen, in `--brand` |
| Section title | Inter Tight | 26 px / 700 | `-0.03em` |
| Big numbers | Inter Tight | 44–52 px / 800 | Score, countdown; `tabular-nums` |
| Body | Inter | 15 px / 400, line-height 1.55 | Measure ≤ 66ch |
| Label / kicker | Inter | 11.5–12 px / 500–600 | Kickers uppercase `+0.08em` |
| Evidence | JetBrains Mono | 11.5–13 px / 500 | Amounts, IDs, timings, diffs |

## 5. Space, shape, depth

- **Spacing:** 4 px base: `--s-1` (4) · `--s-2` (8) · `--s-3` (12) · `--s-4` (16) · `--s-5` (20) · `--s-6` (24) · `--s-8` (32) · `--s-12` (48) · `--s-18` (72) between sections.
- **Radii:** `--r-sm` 9 px (inputs, small buttons) · `--r-md` 12–14 px (fields, list rows) · `--r-lg` 18–20 px (cards, composer) · `999px` pills.
- **Depth:** one shadow token, two layers: `0 1px 2px` + `0 12px 32px -12px`, darker in dark mode. The *active* agent gets a 4 px tinted halo in its own colour, which is how the eye finds "who is working now".
- **Layout:** max width 1180 px. The run is one always-dark **console** (a deliberate contrast block). The result reads like a **document**, not a grid of boxes: summary headline → a hairline-divided stat strip → "Do this next" → a sticky section nav (196 px) beside full-width sections. Below 980 px the nav becomes a sticky horizontal bar and everything is one column; below 640 px the run sheet drops its duration bars and the budget "Why" column hides. **Zero horizontal scroll at 360 px (tested).**
- **Ambient:** a single soft emerald radial glow behind the hero; nothing else decorative.

## 6. Motion

Motion explains state; it never decorates.

| Moment | Motion | Duration |
|---|---|---|
| Agent hand-off | A message bubble rises in, with an arrow from the sender's lifeline to the receiver's | 280 ms |
| Active agent | Card lifts into its tinted halo; progress bar fills | 200 ms ease-out |
| Send-back | The same, but the arrow is dashed rose and points **backwards**, from Devil's Advocate to Workhorse | 280 ms |
| Rule passes | Each of the 12 checks flips to `✓` in a 60 ms stagger; the score bar grows | 300 ms |
| Verdict | A full-width "Verified · 12/12" row closes the conversation; the page scrolls to the result | 400 ms |
| Inline edit | Changed cell flashes `--gold-soft`; re-check result appears in under 50 ms | 600 ms fade |

- `prefers-reduced-motion: reduce` turns every row above into an instant state change; the agent stream also stops artificially pacing events.
- Animations are `transform`/`opacity`/`stroke-dashoffset` only (no layout thrash), and all finish before axe runs in tests.

## 7. Accessibility contract (WCAG 2.2 AA)

- **Keyboard:** everything is reachable in DOM order; `⌘/Ctrl + Enter` generates; tabs use WAI-ARIA arrow keys/Home/End; `Esc` cancels an edit; `⌘/Ctrl + Z` undoes the last edit. Skip link to the result.
- **Focus:** `2 px solid var(--brand)` with `2 px` offset on every interactive element; hover effects also appear on `:focus-visible`; `forced-colors: active` falls back to `CanvasText` outlines and system colours.
- **Targets:** every control is at least 32 × 32 px (24 px minimum per 2.5.8), primary actions 44 px+.
- **Screen readers:** one polite live region announces round summaries ("Round 2: schedule fixed, 12 of 12 checks passed"), never every token; charts are `role="img"` with a full text alternative, and the budget split always has the ledger table beside it as the data source; errors use `aria-invalid` + `aria-describedby`.
- **Language and units:** `lang="en-IN"`, rupees in Indian grouping (₹12,00,000) with a spoken-friendly helper ("12 lakh").
- **Tested:** axe in light and dark at 1280 and 375 px, plus keyboard-only Playwright flows and a 200% zoom check.

## 8. Components

| Component | Module | Contract |
|---|---|---|
| Top bar | `index.html`, `theme.js` | Logo tick, site links, AI status pill (`Gemini live · Groq backup` / `Built-in planner`), theme toggle with `aria-pressed`, remembered |
| Composer | `form.js` | Four labelled fields in one row, a hint under each, a live per-guest line, samples, an impossible-brief chip and "Open my last plan" |
| Run console | `run/room.js`, `run/heads.js`, `run/seq.js` | A live **sequence diagram**: three agent columns with lifelines; self-messages for work, arrows for hand-offs, dashed rose arrows for send-backs; per-agent calls, tokens, seconds and provider at the end; the 12 checks beside it; a run clock |
| Summary | `result/summary.js` | Badge, headline with the one serif accent word, actions (calendar, share, save, print), the stat strip, and a "What needs fixing" card with Auto-balance when edits break a rule |
| Do this next | `result/next.js` | The three soonest open steps, tickable, with "soon" dates highlighted |
| Section nav | `result/toc.js` | Sticky links with counts; `aria-current` follows the section in view |
| Road to the day | `result/timeline.js` | Milestones grouped by month with date tiles, ending on a gold event-day row |
| On the day | `result/dayof.js` | Run sheet with each slot's length drawn to scale (SVG) |
| Budget | `result/budget.js` | To-scale SVG split, legend, editable ledger, live balance line, Auto-balance; edits re-check in 220 ms and can be undone |
| Checklist | `result/checklist.js` | Grouped by task, tickable, progress bar; ticks shared with "Do this next" |
| Proof | `result/proof.js`, `diff.js` | One card per send-back: problems caught, paired before/after lines (`Venue: ₹3,50,000 → ₹3,30,000`), outcome; then which provider each agent used and what it cost |
| Stress test | `result/whatif.js` | Five scenarios (`aria-pressed`), each re-checked in code with no AI call |
| Impossible brief | `result/counter.js` | Honest refusal plus three option cards, two of them one-click re-plans |
| Toast | `toast.js` | `role="status"`, an optional Undo, 6 s, paused on hover |

### Rendering and security rules
- Every view is a pure function `(viewModel) => HTMLElement`, built with `createElement`, `createElementNS` and `textContent` only. **No `innerHTML`, no inline `style` attributes, no `.style` writes, no inline handlers.** Bars, the budget split and duration bars are SVG with numeric attributes or a fixed set of CSS classes; `dom.js` rejects `on*`, `style` and `srcdoc` attributes.
- CSP: `default-src 'self'`, `font-src 'self'`, no `unsafe-inline`, plus `require-trusted-types-for 'script'` so the browser itself blocks any HTML-injection sink.
- Views never compute money, dates or verdicts. The rules live once, on the server (`app/rules/`); inline edits call `/api/check` and `/api/rebalance`.

## 9. Screens

| # | Screen | Treatment |
|---|---|---|
| 1 | **Hero + composer** | "3 agents that check each other's work" pill; headline "Plan any event. Get it *pakka.*"; the composer; three trust lines |
| 2 | **Watch the agents work** | The dark run console: sequence diagram + the 12 checks + run clock |
| 3 | **Your plan** | Summary and actions → stat strip → Do this next → sticky nav beside Road to the day · On the day · Budget · Checklist · Proof · Stress test |
| 3b | **Can't work as entered** | Rose badge, the reason in one sentence, three option cards |
| 4 | **How it works** | The three agents, then all 12 checks, each with a one-line "why it matters" |
