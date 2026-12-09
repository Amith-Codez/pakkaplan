# Code quality

## Enforced, not hoped for
CI fails the build if any of these slip:

| Check | Setting |
|---|---|
| Python lint | **ruff**: pycodestyle, pyflakes, bugbear, bandit (security), pylint, simplify, and mccabe complexity ≤ 8 |
| Python format | `ruff format --check` |
| Python types | **mypy --strict** on `app/` and `tests/`: 0 issues in 34 files |
| JS lint | **ESLint**: ≤ 200 lines per file, ≤ 30 lines per function, complexity ≤ 8, no `innerHTML`, no unused code |
| JS types | **TypeScript `checkJs` in strict mode** over JSDoc-typed ES modules |
| Tests | 98% branch coverage, with a 95% gate |
| Supply chain | `pip-audit`, `npm audit`, CodeQL |

## Structure
```
app/
  agents/        mastermind · workhorse · devils_advocate (one class per role, same base)
  rules/         checks (12 rules) · repair · whatif · diff · catalog (planning numbers as data)
  llm/           LLMClient protocol · Gemini and Groq adapters · fail-over chain with circuit breaker
  orchestrator   the agent loop: assign → work in parallel → review → send back → repair
  api/           thin HTTP layer: validate, stream, rate-limit
  security/      headers, body limit, rate limiter
public/js/
  run/           the live agent console
  result/        one module per plan section
  dom.js         the only way to build DOM (text nodes only, refuses style, srcdoc and on*)
```

## Design decisions
- **The model writes; code decides.** AI drafts plans and spots real-world risks. Arithmetic, dates and the 12 rules are deterministic Python, so a plan shown as verified really is verified.
- **One source of truth.** Planning numbers (catering per guest, lead times, budget shares) live in `app/rules/catalog.py`. The rules, the repair step and the built-in planner all read them.
- **Dependency injection.** Agents take an `LLMClient` protocol, so tests swap in a scripted fake and production swaps providers without touching agent code.
- **Strict models at every boundary.** Pydantic with `extra="forbid"` and bounds on every number and list, for the request and for every AI answer.
- **No framework on the frontend.** Small typed ES modules and CSS with no build step; the whole frontend is easy to read in one sitting.
- **Prompts are files** (`prompts/*.md`), reviewed like code and listed in [PROMPTS.md](PROMPTS.md).
