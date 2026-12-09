// @ts-check
/** The twelve checks in plain words, and the live rule grid. */
import { h, render } from './dom.js';

/** @type {Record<string, string>} */
export const RULE_LABELS = {
  BUDGET_SUM: 'Money adds up exactly',
  POSITIVE_AMOUNTS: 'No zero or negative lines',
  CONTINGENCY: '5–10% kept for surprises',
  CATERING_PER_GUEST: 'Every guest is fed',
  REQUIRED_CATEGORIES: 'Nothing essential missing',
  DEADLINE_WINDOW: 'Dates between today and the day',
  DAY_OF_ORDER: 'Event day runs in order',
  NO_OVERLAP: 'No clashing time slots',
  LEAD_TIME: 'Venue and food booked in time',
  CHECKLIST_COVERAGE: 'Every task has a to-do',
  TASK_IDS: 'Every assigned task completed',
  FEASIBILITY: 'The budget can work at all',
};
export const RULE_IDS = Object.keys(RULE_LABELS);

/** @param {string} id */
export const ruleLabel = (id) => RULE_LABELS[id] ?? 'AI review: real-world risk';

/**
 * Draw the twelve rules, each pending, passed or failed.
 * @param {HTMLElement} list
 * @param {string[] | null} passed  null means "not checked yet"
 * @param {boolean} [stagger]
 */
export function drawRules(list, passed, stagger = false) {
  render(list, RULE_IDS.map((id, i) => {
    const state = passed === null ? 'pending' : passed.includes(id) ? 'pass' : 'fail';
    const item = h('li', { class: 'rule', 'data-state': stagger ? 'pending' : state },
      h('span', { class: 'mark', 'aria-hidden': 'true' }, state === 'fail' ? '!' : '✓'),
      h('span', {}, RULE_LABELS[id]),
      h('span', { class: 'sr-only' }, state === 'pending' ? ' (not checked yet)' : state === 'pass' ? ' (passed)' : ' (failed)'));
    if (stagger) window.setTimeout(() => item.setAttribute('data-state', state), 70 * i);
    return item;
  }));
}
