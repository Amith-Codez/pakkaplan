# Efficiency

Measured on the live deployment (Vercel) on 9 Dec 2026.

| Measure | Result |
|---|---|
| A clean plan | **5 AI calls** (1 Mastermind, 3 Workhorse in parallel, 1 review) |
| A real live run with one send-back | **11 s**, 6 AI calls, 12/12 checks |
| Editing, Rebalance, any of the 5 stress tests | **0 AI calls**, a few milliseconds, pure code |
| A repeat of the same brief on the same day | **0 AI calls**, served from the cache |
| Frontend weight | ~430 KB in total, with no framework and no third-party requests; fonts are subset woff2 files, 2 of them preloaded |

## How
- **Parallel work.** Workhorse completes schedule, budget and checklist at the same time (`asyncio.gather`).
- **Redo only what failed.** A send-back returns just the failing package; everything else is kept as is.
- **One AI review.** The model review runs in round 1 only; later rounds use the 12 code rules, which are instant.
- **Code before AI.** An impossible brief (₹50,000 for 500 guests) is caught by code before any AI call and answered with counter-offers.
- **Cache.** Identical briefs on the same day hit an in-memory LRU cache.
- **Fail fast, not slow.** 15 s per AI call and 55 s per run (inside Vercel's 60 s limit). A provider that fails twice in a row rests for 30 s (circuit breaker), so an outage costs one slow call, not one per agent step. Groq takes over from Gemini, and the built-in planner backs up both.
- **Pooled connections.** Groq calls reuse one HTTP connection per event loop.
- **Small, fast payloads.** Progress streams as NDJSON, so the user sees the first agent step in well under a second.
