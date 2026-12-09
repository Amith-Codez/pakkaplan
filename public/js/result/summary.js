// @ts-check
/** The top of the result: verdict headline, actions, the stat strip and failing checks. */
import { h, render } from '../dom.js';
import { daysBetween, grouped, inr, longDay, plural, todayIST, words } from '../format.js';
import { eventName } from '../labels.js';
import { ruleLabel } from '../rules.js';
import { nextCard } from './next.js';

/** @typedef {import('../state.js').State} State */
/** @typedef {{calendar: () => void, share: () => void, print: () => void, save: () => void, rebalance: () => void}} Actions */

/** @param {State} s */
const typeName = (s) => eventName(s.brief.event_type);

/** @param {State} s */
function headline(s) {
  const failing = 12 - s.passed.length;
  if (!s.approved) return [`${plural(failing, 'check')} failing after your edits`];
  if (s.edited) return ['Your edits still hold. ', h('em', { class: 'accent' }, 'Pakka.')];
  return [`Your ${typeName(s)} plan is `, h('em', { class: 'accent' }, 'pakka.')];
}

/** @param {Actions} on */
const actions = (on) => h('div', { class: 'actions no-print' },
  h('button', { class: 'btn', type: 'button', onclick: on.calendar }, 'Add to calendar'),
  h('button', { class: 'btn', type: 'button', onclick: on.share }, 'Share'),
  h('button', { class: 'btn', type: 'button', onclick: on.save }, 'Save .json'),
  h('button', { class: 'btn btn-dark', type: 'button', onclick: on.print }, 'Print / PDF'));

/**
 * @param {string} label @param {import('../dom.js').Child | import('../dom.js').Child[]} value
 * @param {string} foot @param {string} [tone]
 */
const stat = (label, value, foot, tone = '') => h('div', { class: 'stat', 'data-tone': tone },
  h('dt', {}, label), h('dd', {}, value), h('dd', { class: 'foot' }, foot));

/** @param {State} s */
function engine(s) {
  if (s.cached) return 'First run · replayed instantly';
  const providers = [...new Set(Object.values(s.agents).map((a) => a.provider))].join(' · ');
  return `${plural(s.meter.ai_calls, 'AI call')} · ${providers || 'Built-in planner'}`;
}

/** @param {State} s */
function strip(s) {
  const days = daysBetween(todayIST(), s.brief.event_date);
  const fixed = s.audit.length;
  return h('dl', { class: 'strip card' },
    stat('Days to go', [String(days), h('small', {}, days === 1 ? 'day' : 'days')], longDay(s.brief.event_date)),
    stat('Per guest', inr(Math.floor(s.brief.budget_inr / s.brief.guests)), `${grouped(s.brief.guests)} guests · ${words(s.brief.budget_inr)}`),
    stat('Checks passed', [String(s.passed.length), h('small', {}, '/ 12')], s.approved ? 'Every rule holds' : `${12 - s.passed.length} failing`, s.approved ? 'ok' : 'bad'),
    stat('Mistakes caught', String(fixed), fixed ? `Fixed over ${plural(s.rounds, 'round')}` : 'Clean on the first check'),
    stat('Made in', [s.meter.seconds.toFixed(1), h('small', {}, 's')], engine(s)));
}

/** @param {State} s @param {Actions} on */
function failCard(s, on) {
  return h('div', { class: 'card fail' },
    h('strong', {}, 'What needs fixing'),
    h('ul', {}, s.issues.map((i) => h('li', {}, `${ruleLabel(i.rule_id)}: ${i.message}`))),
    h('div', { class: 'actions' }, h('button', { class: 'btn btn-dark btn-sm', type: 'button', onclick: on.rebalance }, 'Auto-balance the budget')));
}

/**
 * @param {HTMLElement} root @param {State} s @param {Actions} on
 */
export function drawSummary(root, s, on) {
  render(root,
    h('div', { class: 'summary' },
      h('div', {},
        h('p', { class: 'badge', 'data-tone': s.approved ? 'ok' : 'bad' }, s.approved ? '✓ Plan verified' : '✕ Needs attention'),
        h('h2', { id: 'verdict-title' }, headline(s)),
        h('p', { class: 'meta' }, `${longDay(s.brief.event_date)} · ${grouped(s.brief.guests)} guests · ${inr(s.brief.budget_inr)}`)),
      actions(on)),
    strip(s),
    s.approved ? null : failCard(s, on),
    nextCard(s));
}
