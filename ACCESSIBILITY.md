# Accessibility

Target: **WCAG 2.2 AA**. Checked automatically with **axe-core** in a real browser (Playwright) on the home page, every plan tab, and the impossible-brief screen, in **light and dark mode**. Result: **0 violations**. See `tests/e2e/a11y.spec.js`.

| Need | What PakkaPlan does |
|---|---|
| Screen readers | Every input has a label (visually hidden in the one-sentence form). Agent progress is announced via a polite live region: round summaries only, not every step. `aria-busy` is set while agents work. Rule results include "(passed)" or "(failed)" text |
| Keyboard | Skip link; logical tab order; WAI-ARIA tabs with ←/→/Home/End; the scrollable activity feed is focusable; visible 3 px focus ring |
| Errors | `role="alert"` message, the field marked `aria-invalid`, and focus moved to the field. Messages say how to fix the problem ("Pick an event date from tomorrow up to two years ahead.") |
| Focus management | When the plan is ready, focus moves to the result section so keyboard and screen-reader users land on it |
| Colour | All text meets AA contrast in both themes. Pass and fail always use a mark (✓ / !) plus text, never colour alone |
| Motion | `prefers-reduced-motion` disables all animation (stamp, pulse, fade-ins) |
| Touch | Buttons, chips, tabs, checkboxes and inputs are at least 44 px tall |
| Language and money | `lang="en-IN"`; amounts are written in Indian grouping and in words ("₹12 lakh") |
| Print | A print stylesheet prints all plan tabs without the controls |
