// @ts-check
/** Checklist tab: items grouped by task, tick-off saved on this device, with a progress ring. */
import { h, render } from '../dom.js';
import { shortDay } from '../format.js';

const KEY = 'pakkaplan.ticks.v1';

/** @typedef {import('../api.js').Plan} Plan @typedef {import('../api.js').Brief} Brief */

/** @returns {Record<string, boolean>} */
function load() {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}

/** @param {Record<string, boolean>} ticks */
function save(ticks) {
  try { localStorage.setItem(KEY, JSON.stringify(ticks)); } catch { /* storage full or blocked: ticks stay for this visit */ }
}

/** @param {Brief} brief @param {string} text */
const itemKey = (brief, text) => `${brief.event_type}|${brief.event_date}|${text}`;

/** @param {Plan} plan @param {Brief} brief */
export function checklistPanel(plan, brief) {
  const ticks = load();
  const ring = h('div', { class: 'ring', role: 'img' });
  const label = h('p', { class: 'muted' });
  const update = () => {
    const done = plan.checklist.filter((c) => ticks[itemKey(brief, c.text)]).length;
    const p = plan.checklist.length ? Math.round((done / plan.checklist.length) * 100) : 0;
    ring.style.setProperty('--p', String(p));
    ring.setAttribute('aria-label', `${p}% done`);
    render(ring, h('span', {}, `${p}%`));
    label.textContent = `${done} of ${plan.checklist.length} done · saved on this device only`;
  };
  update();
  const groups = plan.tasks.map((t) => {
    const items = plan.checklist.filter((c) => c.task_id === t.id).sort((a, b) => a.due_date.localeCompare(b.due_date));
    if (!items.length) return null;
    return h('div', { class: 'group' }, h('h4', {}, `${t.id} · ${t.title}`),
      items.map((c) => box(c, brief, ticks, update)));
  });
  return h('div', {}, h('div', { class: 'progress' }, ring, label), groups);
}

/**
 * @param {import('../api.js').ChecklistItem} c @param {Brief} brief
 * @param {Record<string, boolean>} ticks @param {() => void} update
 */
function box(c, brief, ticks, update) {
  const key = itemKey(brief, c.text);
  const input = /** @type {HTMLInputElement} */ (h('input', { type: 'checkbox' }));
  input.checked = Boolean(ticks[key]);
  input.addEventListener('change', () => { ticks[key] = input.checked; save(ticks); update(); });
  return h('label', { class: 'check' }, input, h('span', {}, c.text), h('span', { class: 'due' }, `by ${shortDay(c.due_date)}`));
}
