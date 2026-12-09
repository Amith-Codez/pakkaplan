// @ts-check
/** "What if…?" stress tests. Each re-checks the plan in code, instantly, with no AI call. */
import * as api from '../api.js';
import { announce, h, render } from '../dom.js';
import { ruleLabel } from '../rules.js';
import { section } from './section.js';

const SCENARIOS = [
  { id: 'guests_up_20', label: '20% more guests' },
  { id: 'budget_down_10', label: 'Budget cut by 10%' },
  { id: 'caterer_cancels', label: 'Caterer cancels' },
  { id: 'runs_over_45', label: 'Opening runs 45 min over' },
  { id: 'moved_earlier_14', label: 'Moved 2 weeks earlier' },
];

/** @param {() => import('../state.js').State | null} get */
export function whatIfSection(get) {
  const out = h('div', { 'aria-live': 'polite' });
  const buttons = SCENARIOS.map((sc) => h('button', { class: 'btn', type: 'button', 'aria-pressed': 'false',
    onclick: (/** @type {Event} */ ev) => void run(sc, /** @type {HTMLElement} */ (ev.currentTarget), out, get) }, sc.label));
  return section('whatif', 'Stress test', 'Real life happens. See what breaks before it does.', [h('div', { class: 'scenarios', role: 'group', 'aria-label': 'Scenarios' }, buttons), out]);
}

/** @param {{id: string, label: string}} sc @param {HTMLElement} button @param {HTMLElement} out @param {() => any} get */
async function run(sc, button, out, get) {
  const s = get();
  if (!s) return;
  button.parentElement?.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  try {
    const r = await api.stress(s.brief, s.plan, sc.id);
    report(out, sc.label, r.issues.map((i) => `${ruleLabel(i.rule_id)}: ${i.message}`));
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
  announce(n ? `${n} checks break.` : 'The plan still holds.');
}
