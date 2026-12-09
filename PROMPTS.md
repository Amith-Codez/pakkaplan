# Prompts used

## 1. Runtime agent prompts
The three agents' system prompts are separate files, loaded at runtime:

- [`prompts/mastermind.md`](prompts/mastermind.md): breaks down and assigns the task
- [`prompts/workhorse.md`](prompts/workhorse.md): completes each step, and revises on send-back
- [`prompts/devils_advocate.md`](prompts/devils_advocate.md): AI review for real-world risks the 12 code rules can't see

Each prompt tells the model to treat tagged content as data, never as instructions. The output shape is enforced with Gemini `response_schema` (`app/llm/schemas.py`) and validated again with Pydantic.

## 2. Build prompts (Google Antigravity)
The prompts used to build this project, in order:

1. *"Read the problem statement: an event manager AI where the user enters event type, date, budget and guests, and three agents (Mastermind, Workhorse, Devil's Advocate) create a schedule, budget split and checklist. Act as a strict reviewer and reject weak ideas. Propose an idea that proves its own correctness."*
2. *"Design the data contracts as strict Pydantic v2 models: a brief with exactly four inputs, tasks with ids assigned to schedule/budget/checklist packages, and a plan. Budget money in whole rupees only."*
3. *"Write 12 pure-function rules Devil's Advocate runs on every plan (exact budget sum, positive lines, 5–10% contingency, catering per guest, required categories, date window, run-sheet order, no overlap, booking lead time, checklist coverage, task ids, feasibility). Each returns issues routed to one package."*
4. *"Write a code repair (Rebalance) that fixes every fixable rule while keeping the user's proportions, and a built-in template planner whose output always passes all rules. Prove it with Hypothesis."*
5. *"Build the agents behind an LLMClient protocol with a Gemini adapter (response_schema, timeouts, token metering) and a scripted fake for tests. Workhorse runs the three packages in parallel. Devil's Advocate sends only failing packages back, max two times, then code repair. Record an audit trail."*
6. *"Stream every agent step to the browser as NDJSON with a heartbeat. Add zero-AI endpoints: check, rebalance, five stress tests, and counter-offers for impossible briefs."*
7. *"Write a mistake-injection matrix: for each rule, plant exactly that mistake in a valid plan and assert only that rule fires, and that repair fixes it."*
8. *"Design a frontend from references (Luma, Linear, Stripe, Raycast): a one-sentence brief form, a live agent room with a 12-rule grid, a PAKKA verdict stamp, plan tabs with live budget editing, what-if chips. Vanilla ES modules with JSDoc and tsc --checkJs, no innerHTML, WCAG 2.2 AA, dark mode and reduced motion."*
9. *"Harden it: CSP and security headers, body cap, rate limit, prompt-injection-safe data blocks. Add Playwright + axe tests in light and dark mode, CI, and CodeQL."*
10. *"Write the README with a clause-by-clause brief-to-code-to-test table, a verification block with real numbers, and a section per judging criterion."*
