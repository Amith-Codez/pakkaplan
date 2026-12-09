// @ts-check
/** The budget: a to-scale split, an editable ledger, a live balance line and Auto-balance. */
import { h, render, svg } from '../dom.js';
import { grouped, inr, parseRupees, words } from '../format.js';
import { section } from './section.js';

const W = 1000;
const PALETTE = 8;

/** @typedef {import('../state.js').State} State */
/** @typedef {{onEdit: (index: number, amount: number) => void, onRebalance: () => void}} BudgetHandlers */

/** @param {number} part @param {number} whole */
const pct = (part, whole) => `${((part / whole) * 100).toFixed(1)}%`;

/** @param {SVGElement} bar @param {number[]} amounts @param {number} budget */
function drawBar(bar, amounts, budget) {
  const total = Math.max(budget, amounts.reduce((a, b) => a + Math.max(b, 0), 0));
  let x = 0;
  render(bar, amounts.map((amount, i) => {
    const width = (Math.max(amount, 0) / total) * W;
    const rect = svg('rect', { class: `c${i % PALETTE}`, x: x.toFixed(1), y: 0, width: Math.max(0, width - 2).toFixed(1), height: 16, rx: 3 });
    x += width;
    return rect;
  }));
}

/** @param {HTMLElement} line @param {number[]} amounts @param {number} budget @param {() => void} onRebalance */
function drawBalance(line, amounts, budget, onRebalance) {
  const gap = budget - amounts.reduce((a, b) => a + b, 0);
  line.dataset.tone = gap === 0 ? 'ok' : 'bad';
  const text = gap === 0 ? `✓ Every rupee of ${inr(budget)} is assigned` : gap > 0 ? `⚠ ${inr(gap)} not assigned yet` : `⚠ ${inr(-gap)} over budget`;
  render(line, h('span', {}, text),
    gap === 0 ? null : h('button', { class: 'btn btn-dark btn-sm', type: 'button', onclick: onRebalance }, 'Auto-balance'));
}

/**
 * @param {import('../api.js').BudgetLine} line @param {number} i @param {number} budget
 * @param {(amount: number) => void} onChange
 */
function row(line, i, budget, onChange) {
  const share = h('td', { class: 'share' }, pct(line.amount_inr, budget));
  const input = /** @type {HTMLInputElement} */ (h('input', {
    class: 'amt', type: 'text', inputmode: 'numeric', value: grouped(line.amount_inr), id: `amt-${i}`,
    'aria-label': `${line.category} amount in rupees`, autocomplete: 'off',
  }));
  input.addEventListener('input', () => {
    const n = parseRupees(input.value) ?? 0;
    share.textContent = pct(n, budget);
    onChange(n);
  });
  input.addEventListener('blur', () => { input.value = grouped(parseRupees(input.value) ?? 0); });
  return h('tr', {}, h('th', { scope: 'row' }, line.category), h('td', { class: 'r' }, input), share, h('td', { class: 'why' }, line.why));
}

/** @param {State} s @param {BudgetHandlers} on */
export function budgetSection(s, on) {
  const budget = s.brief.budget_inr;
  const amounts = s.plan.budget.map((b) => b.amount_inr);
  const bar = svg('svg', { class: 'stack', viewBox: `0 0 ${W} 16`, preserveAspectRatio: 'none', role: 'img',
    'aria-label': `Budget split: ${s.plan.budget.map((b) => `${b.category} ${pct(b.amount_inr, budget)}`).join(', ')}` });
  const balance = h('div', { class: 'balance', role: 'status' });
  const refresh = () => { drawBar(bar, amounts, budget); drawBalance(balance, amounts, budget, on.onRebalance); };
  const rows = s.plan.budget.map((line, i) => row(line, i, budget, (n) => { amounts[i] = n; refresh(); on.onEdit(i, n); }));
  refresh();
  const body = [
    h('div', { class: 'total' }, h('b', { class: 'num' }, inr(budget)), h('span', { class: 'muted' }, `${words(budget)} across ${s.plan.budget.length} heads`)),
    bar,
    h('ul', { class: 'legend' }, s.plan.budget.map((b, i) => h('li', {}, h('span', { class: `sw c${i % PALETTE}`, 'aria-hidden': 'true' }), b.category))),
    h('div', { class: 'table-wrap' }, h('table', {},
      h('caption', { class: 'sr-only' }, 'Budget lines. Edit any amount; the 12 checks re-run instantly.'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Head'), h('th', { scope: 'col', class: 'r' }, 'Amount (₹)'), h('th', { scope: 'col', class: 'r' }, 'Share'), h('th', { scope: 'col', class: 'why' }, 'Why'))),
      h('tbody', {}, rows))),
    balance,
  ];
  return section('budget', 'Budget split', 'Edit any amount. Devil’s Advocate re-checks all 12 rules as you type, with no AI call.', body);
}
