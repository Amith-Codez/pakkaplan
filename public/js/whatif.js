// @ts-check
/** "What if…?" stress tests. Each one re-checks the plan in code with no AI call. */
import * as api from './api.js';
import { announce, h, render } from './dom.js';
import { ruleLabel } from './rules.js';

const SCENARIOS = [
  { id: 'guests_up_20', label: '20% more guests turn up' },
  { id: 'budget_down_10', label: 'Budget is cut by 10%' },
  { id: 'caterer_cancels', label: 'Caterer cancels, rebook late' },
  { id: 'runs_over_45', label: 'Opening runs 45 min over' },
  { id: 'moved_earlier_14', label: 'Event moves 2 weeks earlier' },
];

/** @typedef {import('./state.js').State} State */

/**
 * @param {HTMLElement} root
 * @param {() => State | null} get
 */
export function drawWhatIf(root, get) {
  const out = h('div', { class: 'whatif-out', 'aria-live': 'polite' });
  const chips = SCENARIOS.map((s) => h('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', onclick: (/** @type {Event} */ ev) => run(s, ev, out, get) }, s.label));
  render(root,
    h('h2', {}, 'What if…?'),
    h('p', { class: 'muted' }, 'Stress-test your plan. Devil’s Advocate re-runs the 12 checks instantly, no AI needed.'),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Stress tests' }, chips),
    out);
}

/**
 * @param {{id: string, label: string}} s @param {Event} ev @param {HTMLElement} out @param {() => State | null} get
 */
async function run(s, ev, out, get) {
  const state = get();
  if (!state) return;
  const button = /** @type {HTMLElement} */ (ev.currentTarget);
  button.parentElement?.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === button)));
  try {
    const r = await api.stress(state.brief, state.plan, s.id);
    report(out, s.label, r.issues.map((i) => `${ruleLabel(i.rule_id)}: ${i.message}`));
  } catch (err) {
    render(out, h('p', { class: 'form-error' }, err instanceof Error ? err.message : 'Stress test failed.'));
  }
}

/** @param {HTMLElement} out @param {string} label @param {string[]} breaks */
function report(out, label, breaks) {
  const n = breaks.length;
  const head = n ? `${label}: ${n} ${n === 1 ? 'check breaks' : 'checks break'}.` : `${label}: your plan still holds. Pakka.`;
  render(out, h('div', { class: 'notice', 'data-tone': n ? 'bad' : 'ok' },
    h('strong', {}, head), n ? h('ul', {}, breaks.map((b) => h('li', {}, b))) : null));
  announce(n ? `${n} checks break. ${breaks.join('. ')}` : 'The plan still holds.');
}
