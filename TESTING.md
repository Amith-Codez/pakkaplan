# Testing

Every claim PakkaPlan makes ("the money adds up", "a mistake is sent back", "it works with a screen reader") has a test that fails if it stops being true. CI runs all of it on every push (`.github/workflows/ci.yml`).

| Suite | Tool | Count | What it proves |
|---|---|---|---|
| Python unit, agent and API tests | pytest | **90 passed** | Agent loop, rules, repair, stress tests, API contract, security headers, rate limit, provider fail-over |
| Coverage gate | pytest-cov | **98% branch coverage** (CI fails below 95%) | Branches, not just lines, are exercised |
| Property-based tests | Hypothesis | 5 properties × hundreds of generated briefs | Invariants hold for *any* input, not only hand-picked examples |
| Frontend unit tests | node:test | **10 passed** | Formatting, diff pairing, state and undo |
| Browser + accessibility | Playwright + axe-core | **11 passed, 0 WCAG 2.2 AA violations** | Real user flows in a real browser, in light, dark, 360 px, and 320 px high-contrast |

Run everything with `make check`.

## The tests that matter most

**Mistake-injection matrix** (`tests/test_injection_matrix.py`). For each of the 12 rules, a valid plan has exactly one mistake planted in it. The test asserts that *only* that rule fires, and that code repair then fixes it. This proves every rule is live, precise (no false alarms) and repairable.

**Property tests** (`tests/test_properties.py`). For any feasible brief:
- money splits never lose or invent a rupee;
- the built-in plan passes all 12 rules;
- counter-offers exist exactly when a brief is infeasible;
- Rebalance always restores the money rules.

**Agent loop with a scripted fake model** (`tests/test_agents.py`, `tests/fakes.py`). The fake model returns chosen mistakes, so these tests are deterministic and need no network:
- only the failing package is sent back, and it carries the exact problems;
- Workhorse's revision is recorded as before/after lines;
- after 2 send-backs, code repairs what is left and labels it;
- if the AI is down, the built-in planner takes over and every rule still applies;
- the AI review is capped and can never clear a failed rule.

**Provider chain** (`tests/test_llm_chain.py`): Gemini → Groq fail-over, the circuit breaker resting a failing provider and recovering, the Groq adapter against a mock transport (HTTP 503, bad JSON, wrong shape), and one pooled connection per event loop.

**API and security** (`tests/test_api.py`): stream order, cache, validation messages, security headers, body-size limit, rate limit, and a spoofed `X-Forwarded-For` that cannot dodge it.

**Browser** (`tests/e2e/a11y.spec.js`):
- the sample run, end to end;
- edit → auto-balance → undo;
- impossible brief → one-click re-plan;
- stress test;
- ticks surviving reload and resume;
- Ctrl+Enter and error focus;
- theme toggle;
- axe scans with a no-sideways-scroll check at every width.

## Principles
- **No network in tests.** Both API keys are removed by an autouse fixture, so a test can never call a real model or leak a key.
- **Behaviour, not implementation.** Tests assert what a user or caller sees: events, plan content, status codes, accessible names.
- **Deterministic.** The fake model, the frozen clock in the breaker tests, and seeded properties give the same result on every run.
