// @ts-check
/** The result area: verdict, what-if, and the tabbed plan with live editing. */
import * as api from './api.js';
import { announce, byId, h, render } from './dom.js';
import { downloadIcs } from './ics.js';
import { auditPanel } from './plan/audit.js';
import { budgetPanel } from './plan/budget.js';
import { checklistPanel } from './plan/checklist.js';
import { schedulePanel } from './plan/schedule.js';
import { tabs } from './plan/tabs.js';
import { drawRules } from './rules.js';
import { getState, patchState } from './state.js';
import { drawVerdict } from './verdict.js';
import { drawWhatIf } from './whatif.js';

const CHECK_DELAY_MS = 250;
let selected = 'schedule';
/** @type {number | undefined} */
let timer;
/** @type {(patch: Partial<import('./api.js').Brief>) => void} */
let replan = () => {};

/** @param {(patch: Partial<import('./api.js').Brief>) => void} fn */
export const onReplan = (fn) => { replan = fn; };

/** Draw everything in the result area from the current state. */
export function drawResult() {
  const s = getState();
  if (!s) return;
  drawVerdict(byId('verdict'), s, (patch) => replan(patch));
  const showPlan = s.feasible;
  byId('whatif').hidden = !showPlan;
  byId('plan').hidden = !showPlan;
  if (!showPlan) return;
  drawWhatIf(byId('whatif'), getState);
  drawPlan();
}

function drawPlan() {
  const s = /** @type {import('./state.js').State} */ (getState());
  const specs = [
    { id: 'schedule', label: 'Schedule', count: s.plan.milestones.length + s.plan.run_sheet.length, panel: schedulePanel(s.plan, s.brief) },
    { id: 'budget', label: 'Budget', count: s.plan.budget.length, panel: budgetPanel(s.plan, s.brief, { onEdit, onRebalance }) },
    { id: 'checklist', label: 'Checklist', count: s.plan.checklist.length, panel: checklistPanel(s.plan, s.brief) },
    { id: 'audit', label: 'Audit', count: s.audit.length, panel: auditPanel(s.audit, s.fallbacks) },
  ];
  render(byId('plan'),
    h('div', { class: 'plan-head' }, h('h2', {}, 'Your plan'),
      h('div', { class: 'tools no-print' },
        h('button', { class: 'btn btn-sm', type: 'button', onclick: () => downloadIcs(s.plan, s.brief) }, 'Add to calendar (.ics)'),
        h('button', { class: 'btn btn-sm', type: 'button', onclick: () => window.print() }, 'Print'))),
    tabs(specs, selected, (id) => { selected = id; drawPlan(); }));
}

/** @param {number} index @param {number} amount */
function onEdit(index, amount) {
  const s = getState();
  if (!s) return;
  const budget = s.plan.budget.map((b, i) => (i === index ? { ...b, amount_inr: amount } : b));
  patchState({ plan: { ...s.plan, budget }, edited: true });
  window.clearTimeout(timer);
  timer = window.setTimeout(recheck, CHECK_DELAY_MS);
}

async function recheck() {
  const s = getState();
  if (!s) return;
  try {
    const r = await api.check(s.brief, s.plan);
    patchState({ approved: r.approved, passed: r.passed, issues: r.issues });
    drawVerdict(byId('verdict'), /** @type {any} */ (getState()), replan);
    drawRules(byId('rules'), r.passed);
    announce(r.approved ? 'All 12 checks pass.' : `${r.issues.length} checks failing.`);
  } catch (err) {
    announce(err instanceof Error ? err.message : 'Check failed.');
  }
}

async function onRebalance() {
  const s = getState();
  if (!s) return;
  const r = await api.rebalance(s.brief, s.plan);
  patchState({ plan: r.plan, approved: r.approved, passed: r.passed, issues: r.issues, edited: true });
  selected = 'budget';
  drawResult();
  drawRules(byId('rules'), r.passed);
  announce(r.approved ? 'Rebalanced. All 12 checks pass.' : 'Rebalanced, but some checks still fail.');
  document.getElementById('tab-budget')?.focus();
}
