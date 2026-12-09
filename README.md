# PakkaPlan: the event plan that proves itself

[![CI](https://github.com/Amith-Codez/pakkaplan/actions/workflows/ci.yml/badge.svg)](https://github.com/Amith-Codez/pakkaplan/actions/workflows/ci.yml) [![CodeQL](https://github.com/Amith-Codez/pakkaplan/actions/workflows/codeql.yml/badge.svg)](https://github.com/Amith-Codez/pakkaplan/actions/workflows/codeql.yml) ![Coverage 98%](https://img.shields.io/badge/coverage-98%25_branch-brightgreen) ![WCAG 2.2 AA](https://img.shields.io/badge/WCAG_2.2_AA-0_violations-brightgreen) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

> **Three agents. Every mistake caught. Proven.**
> *Pakka* (Hindi/Marathi): confirmed, rock-solid.

You enter four things: **event type, date, budget, guests**. Three AI agents build a **schedule, budget split and checklist**. **Mastermind** breaks the work down and assigns it, **Workhorse** completes each step, and **Devil's Advocate** checks every rupee, date and task against 12 hard rules plus an AI review, then sends the faulty work back until the plan holds.

Then PakkaPlan goes further: **edit any amount and the 12 checks re-run instantly with no AI call**, stress-test the plan ("20% more guests turn up"), and when a brief simply can't work (₹50,000 for 500 guests) it **refuses to fake a plan** and offers honest counter-offers you can apply in one tap.

**Live app:** https://pakkaplan.vercel.app · **Stack:** Python 3.12, FastAPI, Pydantic v2, Gemini (google-genai) with Groq as automatic backup, vanilla JS modules, Vercel

| The agents at work (a real Gemini run) | The proof |
|---|---|
| ![Live sequence diagram: Mastermind assigns 8 tasks, Workhorse completes them, Devil's Advocate finds 4 problems and sends Budget and Checklist back (dashed arrows going backwards) twice, then approves 12/12](docs/agent-console.png) | ![Proof section: each send-back with the problems caught and the exact before and after lines, such as Venue ₹3,50,000 to ₹3,30,000](docs/proof.png) |

---

## Verification (reproduce with `make check`)

| What | Result |
|---|---|
| Mistake-injection matrix: one planted mistake per rule | **12/12 caught by exactly that rule** |
| Code repair on planted mistakes | **11/11 fixable mistakes repaired** (FEASIBILITY is refused, by design) |
| Python tests (pytest + Hypothesis property tests) | **90 passed**, **98% branch coverage** (gate: 95%) |
| Browser tests (Playwright) incl. axe-core WCAG 2.2 AA in light, dark **and** 360 px phone width | **11 passed, 0 violations** |
| Frontend unit tests (node:test) | **10 passed** |
| Types | **mypy --strict: 0 issues** · **tsc --checkJs strict: 0 errors** |
| Lint | **ruff: 0** · **ESLint: 0** (≤200 lines/file, ≤30 lines/function, complexity ≤8, no `innerHTML`) |
| AI calls per plan | **5** on a clean run (1 Mastermind + 3 Workhorse in parallel + 1 review), **+1 per package sent back**, max 2 send-backs |

---

## The brief, clause by clause

| Problem statement says | PakkaPlan does | Code | Proof (test) |
|---|---|---|---|
| "user enters the event type, date, budget and number of guests" | Exactly 4 inputs, written as one sentence. Strict validation: enum type, date from tomorrow to 2 years ahead, whole rupees ₹1,000–₹10 crore, 1–5,000 guests. Unknown fields are rejected. | `app/models.py` → `EventBrief`; `app/api/routes.py` → `date_problem`; `public/js/form.js` → `readBrief` | `tests/test_api.py::test_bad_input_is_rejected_with_a_clear_message`, `test_event_date_must_be_tomorrow_to_two_years` |
| "create a schedule, budget split and checklist" | Milestone timeline and event-day run sheet; budget in exact whole rupees with a one-line *why* per line; checklist with due dates, tick-off saved on device | `app/models.py` → `Plan`; `public/js/result/*.js` | `tests/test_injection_matrix.py::test_clean_plan_passes_all_rules` |
| "Mastermind: breaks down and assigns the task" | Splits the event into 6–10 tasks, each assigned to one work package (schedule / budget / checklist) with acceptance criteria | `app/agents/mastermind.py` → `Mastermind.plan`; `prompts/mastermind.md` | `tests/test_agents.py::test_unusable_task_breakdown_is_replaced` |
| "Workhorse: completes each step" | Completes all three packages **in parallel** (`asyncio.gather`); the UI ticks off every task id; on a send-back it receives the exact problems and its previous answer | `app/agents/workhorse.py` → `Workhorse.complete`; `app/orchestrator.py` → `_work` | `tests/test_agents.py::test_feedback_reaches_workhorse_on_send_back` |
| "Devil's Advocate: checks for mistakes" | 12 deterministic rules (they decide) + an AI review for real-world risks such as a missing rain backup (capped at 2 blocking issues; it can add problems but can never clear a failed rule) | `app/agents/devils_advocate.py` → `DevilsAdvocate.review`; `app/rules/checks.py` → `run_checks` | `tests/test_injection_matrix.py` (12/12), `tests/test_agents.py::test_ai_review_is_capped_filtered_and_only_in_round_one` |
| "…and sends work back" | Only the **failing package** goes back, up to 2 times; then a labelled code repair. The run console draws every send-back as an arrow going *back* to Workhorse, and the Proof section shows each problem with the exact before/after lines | `app/orchestrator.py` → `Planner._review_round`, `_repair`, `_audit`; `app/rules/diff.py`; `public/js/run/*.js` | `tests/test_agents.py::test_mistake_is_sent_back_and_only_that_package_is_redone`, `test_stubborn_mistake_is_fixed_by_code_after_two_send_backs`, `test_send_back_shows_exactly_what_changed` |
| "mistakes are easy to miss" | Live edit + instant zero-AI re-check, a Rebalance button, 5 one-tap stress tests, and counter-offers for impossible briefs | `app/api/routes.py` → `check`, `rebalance`, `stress`; `app/rules/whatif.py` | `tests/test_api.py::test_check_rebalance_and_stress_need_no_ai`, `tests/test_whatif.py` |
| "Build and deploy a web app" | FastAPI + static frontend on Vercel, streaming every agent step live (NDJSON) | `api/index.py`, `vercel.json`, `app/api/routes.py` → `plan` | `tests/test_api.py::test_plan_streams_agent_steps_in_order` |

---

## How it works

```mermaid
flowchart LR
  U[You: type, date, budget, guests] --> M[Mastermind<br/>tasks + packages]
  M --> W1[Workhorse<br/>Schedule]
  M --> W2[Workhorse<br/>Budget]
  M --> W3[Workhorse<br/>Checklist]
  W1 & W2 & W3 --> D{Devil's Advocate<br/>12 rules + AI review}
  D -- approved --> P[Pakka plan ✓]
  D -- infeasible --> C[Counter-offers<br/>raise budget · fewer guests · snacks]
  D -- mistakes --> B[Send back only<br/>the failing package]
  B --> W2
  D -- still wrong after 2 rounds --> R[Code repair<br/>labelled in audit] --> P
  P --> E[Edit · Rebalance · What-if<br/>re-checked instantly, no AI]
```

### The 12 rules (Devil's Advocate's code half, `app/rules/checks.py`)

| # | Rule | Catches |
|---|---|---|
| 1 | `BUDGET_SUM` | Lines don't add up **exactly** to the budget (integer rupees, no floats) |
| 2 | `POSITIVE_AMOUNTS` | A zero or negative line |
| 3 | `CONTINGENCY` | Less than 5% or more than 10% kept for surprises |
| 4 | `CATERING_PER_GUEST` | Catering can't feed every guest at the event type's per-plate minimum |
| 5 | `REQUIRED_CATEGORIES` | A category the event can't do without is missing (e.g. Photography at a wedding) |
| 6 | `DEADLINE_WINDOW` | A date before today (India time) or after the event |
| 7 | `DAY_OF_ORDER` | Event-day slots out of order or ending before they start |
| 8 | `NO_OVERLAP` | Two slots at the same time |
| 9 | `LEAD_TIME` | Venue or caterer booked too late (e.g. venue 60 days ahead for weddings) |
| 10 | `CHECKLIST_COVERAGE` | A task with nothing to tick |
| 11 | `TASK_IDS` | An assigned task not completed, or output for a task that doesn't exist |
| 12 | `FEASIBILITY` | The budget can't feed the guests at all, so a counter-offer is shown |

---

## Judging criteria

### Code quality (details in [CODE_QUALITY.md](CODE_QUALITY.md))
- Typed end to end: **Pydantic v2 strict models** (`extra="forbid"`, frozen), **mypy --strict**, and **JSDoc + `tsc --checkJs` strict** on every frontend module.
- Small units: agents, rules, repair, what-if, LLM boundary and HTTP are separate modules. The planner loop is four short steps (`_assign_and_work → _review_round → _repair → _result`).
- Enforced budgets: ESLint fails the build on any file over 200 lines, any function over 30 lines or complexity over 8. Ruff runs with mccabe ≤8 plus bugbear, bandit and pylint rules.
- Planning knowledge is **data**, not scattered constants (`app/rules/catalog.py`), so rules, repair and template all read the same numbers.

### Security (details in [SECURITY.md](SECURITY.md))
- API keys live only in the server environment; `/api/health` reports which providers are configured and never a key.
- Strict input schema, 32 KB body cap, per-IP rate limit (12 plans/min) keyed on the platform's trusted client-IP header, never the spoofable `X-Forwarded-For`, and a single error shape. CI runs `pip-audit` and `npm audit` for known CVEs.
- **Prompt-injection hardening:** user data is sent as JSON inside tags with `<` and `>` escaped, and every AI answer is schema-validated (`response_schema`). Invalid rows are dropped, never trusted. The AI can never override a code rule.
- Headers: strict CSP (`script-src 'self'`, no inline script or style), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, Permissions-Policy, COOP. API docs are disabled in production.
- Frontend never uses `innerHTML` (lint-enforced); all text goes in as text nodes. The DOM helper also refuses `style`, `srcdoc` and string `on*` attributes, and the CSP adds `require-trusted-types-for 'script'`, so the browser itself blocks HTML-injection sinks.

### Efficiency (details in [EFFICIENCY.md](EFFICIENCY.md))
- 5 AI calls for a clean plan; Workhorse's 3 packages run **concurrently**; send-backs redo **only the failing package**; the AI review runs once (round 1).
- Every follow-up action (edit, Rebalance, 5 stress tests) is **pure code: 0 AI calls, milliseconds**.
- Identical briefs on the same day are served from an in-memory LRU cache (per instance).
- 15 s timeout per AI call and 55 s per run (inside Vercel's 60 s limit), with a heartbeat to keep the stream alive; the chain is **Gemini → Groq → built-in planner**. A provider that fails twice in a row rests for 30 s (circuit breaker), so an outage costs one slow call, not one per agent step. Each agent reports which provider answered.
- The frontend has no framework and no build step: small ES modules and CSS. Fonts are self-hosted, subset woff2 files (about 240 KB, 2 preloaded); there are no third-party requests.

### Testing (details in [TESTING.md](TESTING.md))
- **Mistake-injection matrix** (`tests/test_injection_matrix.py`): each rule has a test that plants exactly that mistake into a valid plan and asserts **only** that rule fires, plus a test that code repair fixes it.
- **Property-based tests** (Hypothesis): for *any* brief, money splits never lose a rupee, template plans pass all 12 rules whenever the brief is feasible, counter-offers exist exactly when it isn't, and Rebalance always restores the money rules.
- **Agent-loop tests** with a scripted fake LLM: send-back routing, feedback content, before/after diffs, per-agent stats, repair after 2 rounds, AI outage fallback, AI review capping.
- **Provider-chain tests** (`tests/test_llm_chain.py`): Gemini → Groq fail-over, circuit breaker resting and recovery, Groq adapter against a mock transport (HTTP 503, bad JSON, wrong shape) with one pooled connection per event loop, keys never exposed.
- **API tests**: streaming order, cache, validation, headers, body limit, rate limit.
- **Browser tests** (Playwright): sample run, edit → auto-balance → undo, impossible brief → one-click re-plan, stress test, ticks surviving reload and resume, Ctrl+Enter and error focus, theme toggle, plus axe-core scans in light, dark and at 360 px with a no-sideways-scroll check.
- CI runs all of it on every push (`.github/workflows/ci.yml`), plus CodeQL.

### Accessibility (details in [ACCESSIBILITY.md](ACCESSIBILITY.md))
- **axe-core: 0 WCAG 2.2 AA violations** on every screen, in light and dark mode (automated).
- Every input has a label; errors use `role="alert"`, mark the field `aria-invalid` and move focus to it.
- Live agent progress is announced politely (round summaries only, no chatter); `aria-busy` is set while agents work; focus moves to the result when it's ready.
- A sticky section nav with `aria-current`; skip link; visible focus ring; large targets; colour is never the only signal (✓ / ✕ / − / + marks plus text); edits can be undone from the toast or with ⌘/Ctrl+Z.
- `prefers-reduced-motion` turns off every animation; `prefers-color-scheme` gives a tested dark theme; print stylesheet.

### Problem-statement alignment
All three named agents exist as real, separate components with the exact roles in the brief, and the "sends work back" loop is visible live as a sequence diagram (send-backs are arrows going backwards) and is proven in the Proof section with exact before/after lines. See the clause-by-clause table above.

---

## Run it locally

```bash
make install        # Python venv + npm dev tools + Playwright Chromium
cp .env.example .env  # optional: add GEMINI_API_KEY (without it the built-in planner runs, all rules still apply)
make run            # http://localhost:8000
make check          # lint, types, all tests, browser + accessibility tests
```

## Project structure

```
app/
  agents/        mastermind.py · workhorse.py · devils_advocate.py · base.py (prompt loading, data blocks, metering)
  rules/         checks.py (12 rules) · repair.py (Rebalance) · whatif.py (stress tests, counter-offers)
                 template.py (built-in planner) · catalog.py (per-event knowledge) · money.py (₹ maths)
  llm/           client.py (LLMClient protocol, Gemini + Groq adapters, fail-over chain) · schemas.py
  api/routes.py  /api/plan (NDJSON stream) · /api/check · /api/rebalance · /api/stress · /api/samples · /api/health
  security/      middleware.py (headers, body cap, rate limit)
  orchestrator.py  the Mastermind → Workhorse → Devil's Advocate loop, audit trail, cache
prompts/         the three agents' system prompts (loaded at runtime)
public/          index.html · css/ · fonts/ · js/ (run/ = live console, result/ = plan sections; no framework)
tests/           Python, JS unit, and Playwright + axe suites
PROMPTS.md       the prompts used to build this project in Google Antigravity
```

## Honest limitations
- Per-plate minimums and lead times are sensible Indian defaults per event type, not live vendor prices.
- The rate limit and cache are in memory, so they apply **per server instance**; a shared store (e.g. Redis) would make them global.
- The AI review can only *add* problems, and it runs once per plan to keep cost predictable.
- Tick-offs are saved only in your browser (`localStorage`). PakkaPlan stores nothing on the server.

## License
MIT, see [LICENSE](LICENSE).
