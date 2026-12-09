# Accessibility

Target: **WCAG 2.2 AA**. Checked automatically with **axe-core** in a real browser (Playwright) on the home page, the full plan, and the impossible-brief screen, in **light and dark mode and at 360 px**. Result: **0 violations**. See `tests/e2e/a11y.spec.js`.

| Need | What PakkaPlan does |
|---|---|
| Screen readers | Every input has a label (visually hidden in the one-sentence form). Agent progress is announced via a polite live region: round summaries only, not every step. `aria-busy` is set while agents work. Rule results include "(passed)" or "(failed)" text |
| Keyboard | Skip link; logical tab order; sticky section nav with `aria-current`; the scrollable agent conversation is focusable; ⌘/Ctrl+Enter plans; ⌘/Ctrl+Z undoes an edit; visible 2 px focus ring |
| Errors | `role="alert"` message, the field marked `aria-invalid`, and focus moved to the field. Messages say how to fix the problem ("Pick an event date from tomorrow up to two years ahead.") |
| Focus management | When the plan is ready, focus moves to the result section so keyboard and screen-reader users land on it |
| Colour | All text meets AA contrast in both themes. Pass and fail always use a mark (✓ / ✕, − / + in diffs) plus text, never colour alone. Charts are `role="img"` with a full text alternative, and the budget table beside them is the data source |
| Motion | `prefers-reduced-motion` disables all animation and the pacing of the live agent conversation |
| Touch | Primary actions are 44 px or more; every other control is at least 32 px (above the 24 px minimum in WCAG 2.5.8) |
| Language and money | `lang="en-IN"`; amounts are written in Indian grouping and in words ("₹12 lakh") |
| Print | A print stylesheet prints every plan section without the controls |
