// @ts-check
/** The result area: summary, section nav and plan sections, with live editing and undo. */
import * as api from '../api.js';
import { announce, byId } from '../dom.js';
import { downloadIcs } from '../ics.js';
import { drawRules } from '../rules.js';
import { downloadJson, shareOrCopy } from '../share.js';
import { getState, patchState, remember, undo } from '../state.js';
import { toast } from '../toast.js';
import { budgetSection } from './budget.js';
import { checklistSection } from './checklist.js';
import { drawImpossible } from './counter.js';
import { dayOfSection } from './dayof.js';
import { proofSection } from './proof.js';
import { drawSummary } from './summary.js';
import { timelineSection } from './timeline.js';
import { drawToc } from './toc.js';
import { whatIfSection } from './whatif.js';

const CHECK_DELAY_MS = 220;
/** @type {number | undefined} */
let timer;
let pending = false;
/** @type {(patch: Partial<import('../api.js').Brief>) => void} */
let replan = () => {};

/** @param {(patch: Partial<import('../api.js').Brief>) => void} fn */
export const onReplan = (fn) => { replan = fn; };

const actions = {
  calendar: () => { const s = getState(); if (s) { downloadIcs(s.plan, s.brief); toast('Calendar file downloaded'); } },
  share: async () => {
    const s = getState();
    if (!s) return;
    const how = await shareOrCopy(s);
    if (how !== 'shared') toast(how === 'copied' ? 'Plan copied as text. Paste it anywhere.' : 'Could not share from this browser.');
  },
  save: () => { const s = getState(); if (s) { downloadJson(s); toast('Plan saved as .json'); } },
  print: () => window.print(),
  rebalance: () => void rebalance(),
};

/** Draw the summary only (keeps focus inside the sections while typing). */
function drawTop() {
  const s = getState();
  if (s) drawSummary(byId('verdict'), s, actions);
}

/** Draw everything in the result area from the current state. */
export function drawResult() {
  const s = getState();
  if (!s) return;
  byId('doc').hidden = !s.feasible;
  if (!s.feasible) return drawImpossible(byId('verdict'), s, (patch) => replan(patch));
  drawTop();
  const sections = byId('sections');
  sections.replaceChildren(
    timelineSection(s), dayOfSection(s), budgetSection(s, { onEdit, onRebalance: () => void rebalance() }),
    checklistSection(s), proofSection(s), whatIfSection(getState));
  drawToc(byId('toc'), [
    { id: 'timeline', label: 'Road to the day', count: s.plan.milestones.length + 1 },
    { id: 'dayof', label: 'On the day', count: s.plan.run_sheet.length },
    { id: 'budget', label: 'Budget', count: s.plan.budget.length },
    { id: 'checklist', label: 'Checklist', count: s.plan.checklist.length },
    { id: 'proof', label: 'Proof', count: s.audit.length },
    { id: 'whatif', label: 'Stress test' },
  ]);
}

/** @param {number} index @param {number} amount */
function onEdit(index, amount) {
  const s = getState();
  if (!s) return;
  if (!pending) remember();
  pending = true;
  const budget = s.plan.budget.map((b, i) => (i === index ? { ...b, amount_inr: amount } : b));
  patchState({ plan: { ...s.plan, budget }, edited: true });
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void recheck(`${s.plan.budget[index].category} changed`), CHECK_DELAY_MS);
}

/** @param {string} what */
async function recheck(what) {
  pending = false;
  const s = getState();
  if (!s) return;
  try {
    const r = await api.check(s.brief, s.plan);
    patchState({ approved: r.approved, passed: r.passed, issues: r.issues });
    drawTop();
    drawRules(r.passed);
    announce(r.approved ? 'All 12 checks pass.' : `${r.issues.length} checks failing.`);
    toast(`${what} · ${r.passed.length}/12 checks`, { label: 'Undo', run: () => void undoEdit() });
  } catch (err) {
    toast(err instanceof Error ? err.message : 'Check failed.');
  }
}

async function undoEdit() {
  if (!undo()) return;
  drawResult();
  await recheck('Edit undone');
  byId('sec-budget').scrollIntoView({ block: 'start' });
}

async function rebalance() {
  const s = getState();
  if (!s) return;
  remember();
  const r = await api.rebalance(s.brief, s.plan);
  patchState({ plan: r.plan, approved: r.approved, passed: r.passed, issues: r.issues, edited: true });
  drawResult();
  drawRules(r.passed);
  announce(r.approved ? 'Balanced. All 12 checks pass.' : 'Balanced, but some checks still fail.');
  toast(r.approved ? 'Balanced by code · 12/12 checks' : 'Balanced by code', { label: 'Undo', run: () => void undoEdit() });
  document.getElementById('amt-0')?.focus();
}

/** Keyboard: ⌘/Ctrl+Z undoes the last plan edit when not typing in a field. */
export function initUndoKey() {
  document.addEventListener('keydown', (ev) => {
    const typing = ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement;
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'z' && !ev.shiftKey && !typing && getState()) {
      ev.preventDefault();
      void undoEdit();
    }
  });
}

