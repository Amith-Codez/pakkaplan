// @ts-check
/** Budget tab: allocation bar, editable amounts, a live "left to assign" meter and Rebalance. */
import { h, render } from '../dom.js';
import { grouped, inr, parseRupees } from '../format.js';

const COLORS = ['--mm', '--wh', '--accent', '--warn', '--da', '--ok', '--muted'];

/** @typedef {import('../api.js').Plan} Plan @typedef {import('../api.js').Brief} Brief */
/** @typedef {{onEdit: (index: number, amount: number) => void, onRebalance: () => void}} BudgetHandlers */

/**
 * @param {Plan} plan @param {Brief} brief @param {BudgetHandlers} on
 * @returns {HTMLElement}
 */
export function budgetPanel(plan, brief, on) {
  const bar = h('div', { class: 'alloc', role: 'img', 'aria-label': 'Budget split by category' });
  const meter = h('div', { class: 'meter', role: 'status' });
  const amounts = plan.budget.map((b) => b.amount_inr);
  const refresh = () => { drawBar(bar, plan, amounts, brief); drawMeter(meter, amounts, brief, on.onRebalance); };
  const rows = plan.budget.map((line, i) => row(line, i, brief, (amount) => {
    amounts[i] = amount;
    refresh();
    on.onEdit(i, amount);
  }));
  refresh();
  return h('div', {},
    bar,
    h('ul', { class: 'legend', 'aria-hidden': 'true' }, plan.budget.map((b, i) => legendItem(b.category, i))),
    h('div', { class: 'table-wrap' }, h('table', { class: 'money' },
      h('caption', { class: 'sr-only' }, 'Budget lines. Amounts can be edited; the 12 checks re-run instantly.'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Category'), h('th', { scope: 'col' }, 'Amount (₹)'),
        h('th', { scope: 'col' }, 'Share'), h('th', { scope: 'col', class: 'why' }, 'Why'))),
      h('tbody', {}, rows))),
    meter);
}

/**
 * @param {import('../api.js').BudgetLine} line @param {number} i @param {Brief} brief
 * @param {(amount: number) => void} onChange
 */
function row(line, i, brief, onChange) {
  const share = h('td', { class: 'share' }, pct(line.amount_inr, brief.budget_inr));
  const input = /** @type {HTMLInputElement} */ (h('input', {
    type: 'text', inputmode: 'numeric', value: grouped(line.amount_inr), id: `amt-${i}`,
    'aria-label': `${line.category} amount in rupees`, autocomplete: 'off',
  }));
  input.addEventListener('input', () => {
    const n = parseRupees(input.value) ?? 0;
    share.textContent = pct(n, brief.budget_inr);
    onChange(n);
  });
  input.addEventListener('blur', () => { input.value = grouped(parseRupees(input.value) ?? 0); });
  return h('tr', {}, h('th', { scope: 'row' }, swatch(i), ' ', line.category), h('td', {}, input), share,
    h('td', { class: 'why' }, line.why));
}

/** @param {number} part @param {number} whole */
const pct = (part, whole) => `${((part / whole) * 100).toFixed(1)}%`;

/** @param {number} i */
function swatch(i) {
  const s = h('i', { 'aria-hidden': 'true' });
  s.style.cssText = `display:inline-block;width:10px;height:10px;border-radius:3px;background:var(${COLORS[i % COLORS.length]})`;
  return s;
}

/** @param {string} label @param {number} i */
const legendItem = (label, i) => h('li', {}, swatch(i), label);

/** @param {HTMLElement} bar @param {Plan} plan @param {number[]} amounts @param {Brief} brief */
function drawBar(bar, plan, amounts, brief) {
  const total = Math.max(brief.budget_inr, amounts.reduce((a, b) => a + Math.max(b, 0), 0));
  render(bar, plan.budget.map((b, i) => {
    const seg = h('span', { title: `${b.category}: ${inr(amounts[i])}` });
    seg.style.flex = `0 0 ${(Math.max(amounts[i], 0) / total) * 100}%`;
    seg.style.background = `var(${COLORS[i % COLORS.length]})`;
    return seg;
  }));
}

/** @param {HTMLElement} meter @param {number[]} amounts @param {Brief} brief @param {() => void} onRebalance */
function drawMeter(meter, amounts, brief, onRebalance) {
  const gap = brief.budget_inr - amounts.reduce((a, b) => a + b, 0);
  meter.dataset.tone = gap === 0 ? 'ok' : 'bad';
  const text = gap === 0 ? `Every rupee of ${inr(brief.budget_inr)} assigned` : gap > 0 ? `${inr(gap)} left to assign` : `${inr(-gap)} over budget`;
  render(meter, h('span', {}, text),
    h('button', { class: 'btn btn-sm', type: 'button', onclick: onRebalance }, 'Rebalance with code'));
}
