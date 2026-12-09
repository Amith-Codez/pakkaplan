// @ts-check
/** The twelve checks in plain words, the live checklist in the console, and the rulebook. */
import { byId, calm, h, render } from './dom.js';

/** @type {Record<string, [string, string]>} rule id -> [label, why it matters] */
export const RULES = {
  BUDGET_SUM: ['Money adds up exactly', 'Every rupee is assigned; nothing is lost or invented.'],
  POSITIVE_AMOUNTS: ['No zero or negative lines', 'A ₹0 line is a forgotten cost waiting to happen.'],
  CONTINGENCY: ['5–10% kept for surprises', 'Events always overrun somewhere; this pays for it.'],
  CATERING_PER_GUEST: ['Every guest is fed', 'Food per head meets the realistic minimum for the event.'],
  REQUIRED_CATEGORIES: ['Nothing essential missing', 'Venue, food and reserve are always in the budget.'],
  DEADLINE_WINDOW: ['Dates between today and the day', 'No task is due in the past or after the event.'],
  DAY_OF_ORDER: ['Event day runs in order', 'Every slot starts after the previous one begins.'],
  NO_OVERLAP: ['No clashing time slots', 'Nothing on the day is scheduled on top of something else.'],
  LEAD_TIME: ['Venue and food booked in time', 'Bookings happen early enough to actually get them.'],
  CHECKLIST_COVERAGE: ['Every task has a to-do', 'Each assigned task turns into concrete steps.'],
  TASK_IDS: ['Every assigned task completed', "Workhorse can't silently skip work Mastermind gave it."],
  FEASIBILITY: ['The budget can work at all', "If it can't, you get honest options instead of a fake plan."],
};
export const RULE_IDS = Object.keys(RULES);

/** @param {string} id */
export const ruleLabel = (id) => RULES[id]?.[0] ?? 'AI review: real-world risk';

/**
 * Show each rule as pending, passed or failed, with the score and bar.
 * @param {string[] | null} passed  null means "not checked yet"
 * @param {boolean} [stagger]
 */
export function drawRules(passed, stagger = false) {
  const slow = stagger && !calm();
  render(byId('rules'), RULE_IDS.map((id, i) => {
    const state = passed === null ? 'pending' : passed.includes(id) ? 'pass' : 'fail';
    const item = h('li', { class: 'rule', 'data-state': slow ? 'pending' : state },
      h('span', { class: 'mark', 'aria-hidden': 'true' }, state === 'fail' ? '✕' : '✓'),
      h('span', {}, RULES[id][0], h('span', { class: 'sr-only' }, ` (${state === 'pending' ? 'not checked yet' : state === 'pass' ? 'passed' : 'failed'})`)));
    if (slow) window.setTimeout(() => item.setAttribute('data-state', state), 60 * i);
    return item;
  }));
  const n = passed?.length ?? 0;
  render(byId('score'), String(n), h('small', {}, '/12'));
  byId('score-bar').setAttribute('width', String((n / 12) * 120));
}

/** Fill the "How it works" rulebook. */
export function drawRulebook() {
  render(byId('rulebook'), RULE_IDS.map((id) => h('li', {},
    h('div', {}, h('strong', {}, RULES[id][0]), h('span', {}, RULES[id][1])))));
}
