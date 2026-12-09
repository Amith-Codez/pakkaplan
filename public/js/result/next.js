// @ts-check
/** "Do this next": the three soonest open to-dos, tickable, so the plan starts working today. */
import { h } from '../dom.js';
import { daysBetween, relative, shortDay, todayIST } from '../format.js';
import { isTicked, setTick, tickKey } from '../ticks.js';

/** @typedef {import('../state.js').State} State */

const SOON_DAYS = 7;

/** @param {State} s @returns {{text: string, due: string}[]} */
function upcoming(s) {
  const items = [
    ...s.plan.milestones.map((m) => ({ text: m.title, due: m.due_date })),
    ...s.plan.checklist.map((c) => ({ text: c.text, due: c.due_date })),
  ];
  const seen = new Set();
  return items
    .sort((a, b) => a.due.localeCompare(b.due))
    .filter((i) => !isTicked(tickKey(s.brief, i.text)) && !seen.has(i.text) && seen.add(i.text))
    .slice(0, 3);
}

/**
 * One tickable to-do row (shared with the checklist).
 * @param {State} s @param {{text: string, due: string}} item @param {() => void} [after]
 */
export function todoRow(s, item, after) {
  const key = tickKey(s.brief, item.text);
  const box = /** @type {HTMLInputElement} */ (h('input', { type: 'checkbox', 'aria-label': `Done: ${item.text}` }));
  box.checked = isTicked(key);
  box.addEventListener('change', () => { setTick(key, box.checked); after?.(); });
  const today = todayIST();
  const soon = daysBetween(today, item.due) <= SOON_DAYS;
  return h('li', { class: 'check-row' }, box, h('span', { class: 'text' }, item.text),
    h('span', { class: 'due', 'data-soon': String(soon) }, `${shortDay(item.due)} · ${relative(today, item.due)}`));
}

/** @param {State} s */
export function nextCard(s) {
  const items = upcoming(s);
  if (!s.feasible) return null;
  return h('div', { class: 'card next', 'aria-labelledby': 'next-title' },
    h('div', {}, h('h3', { id: 'next-title' }, 'Do this next'), h('p', { class: 'muted' }, 'The soonest open steps. Tick them off as you go; saved on this device.')),
    items.length
      ? h('ul', { class: 'todo' }, items.map((i) => todoRow(s, i)))
      : h('p', { class: 'empty' }, 'Everything is ticked off. Enjoy the event!'));
}
