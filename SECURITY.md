# Security

## Threat model

| Threat | Mitigation | Where |
|---|---|---|
| Leaked API keys | Keys read from the server environment only; never sent to the browser or logged; `/api/health` reports only provider names; `.env` is git-ignored; tests force both keys off | `app/llm/client.py` → `client_from_env` |
| Prompt injection via inputs | Only 4 typed fields exist (no free text). All data is sent as JSON inside tags with `<` and `>` escaped, so it can't close its tag | `app/agents/base.py` → `block`; test `test_data_blocks_cannot_close_their_own_tags` |
| Malicious or wrong AI output | Gemini `response_schema` / Groq JSON mode, both validated by the same Pydantic schema; invalid rows dropped; the 12 code rules decide; the AI review can only add ≤2 issues and never clear a rule | `app/agents/base.py` → `keep_valid`; `app/agents/devils_advocate.py` |
| Oversized or malformed requests | Strict schemas (`extra="forbid"`, bounds on every number and list), 32 KB body cap, one error shape with no stack traces | `app/models.py`, `app/security/middleware.py` |
| Abuse / cost blow-up | 12 plans/min and 120 checks/min per IP, keyed on Vercel's trusted `x-vercel-forwarded-for` (a spoofed `X-Forwarded-For` is ignored; tested); 15 s per AI call, 55 s per run; circuit breaker on failing providers; max 2 send-backs; cache for repeat briefs | `app/security/middleware.py`, `app/orchestrator.py`, `app/api/routes.py` |
| XSS | No `innerHTML` anywhere (ESLint rule); all text is set as text nodes; the DOM helper refuses `style`, `srcdoc` and string `on*` attributes; CSP `script-src 'self'`, no inline script or style, and `require-trusted-types-for 'script'` | `public/js/dom.js`, `eslint.config.js`, `vercel.json` |
| Clickjacking / sniffing / leaks | `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, Permissions-Policy, COOP, HSTS | `app/security/middleware.py`, `vercel.json` |
| Information disclosure | OpenAPI/docs endpoints disabled; validation errors return a short field message only | `app/main.py` |
| Privacy | Nothing is stored server-side. Tick-offs stay in the user's browser | `public/js/ticks.js`, `public/js/state.js` |

All of the above is covered by tests in `tests/test_api.py` and `tests/test_agents.py`. CodeQL, `pip-audit` and `npm audit` run on every push to `main`.

## Known limits
- The rate limiter is in memory, per serverless instance. A shared store would be needed for a global limit.

## Reporting
Please open a GitHub issue marked **security**, without exploit details, and we'll follow up.
