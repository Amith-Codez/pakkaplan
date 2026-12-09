// @ts-check
/** The verdict card: the PAKKA stamp, run stats, and counter-offers for impossible briefs. */
import { h, render } from './dom.js';
import { grouped, inr, plural, words } from './format.js';
import { ruleLabel } from './rules.js';

/** @typedef {import('./state.js').State} State */

/**
 * @param {HTMLElement} root
 * @param {State} s
 * @param {(patch: {budget_inr?: number, guests?: number}) => void} onOffer
 */
export function drawVerdict(root, s, onOffer) {
  if (!s.feasible && s.counter) return drawImpossible(root, s, onOffer);
  render(root, stampFor(s), s.approved ? passBody(s) : failBody(s));
}

/** @param {State} s */
function stampFor(s) {
  const ok = s.approved;
  const label = ok ? `${s.passed.length}/12 CHECKS` : `${12 - s.passed.length} FAILING`;
  return h('div', { class: 'stamp', 'data-tone': ok ? 'ok' : 'bad', 'aria-hidden': 'true' },
    h('span', {}, ok ? 'PAKKA' : 'NOT YET', h('small', {}, label)));
}

/** @param {State} s */
const passBody = (s) => h('div', {},
  h('h2', { id: 'verdict-title' }, okTitle(s)), h('p', { class: 'muted' }, okBody(s)), stats(s));

/** @param {State} s */
const failBody = (s) => h('div', {},
  h('h2', { id: 'verdict-title' }, `${plural(12 - s.passed.length, 'check')} failing after your edits`),
  h('p', { class: 'muted' }, 'Fix the amounts below, or press Rebalance and code will fix it for you.'),
  h('ul', { class: 'issues' }, s.issues.map((i) => h('li', {}, `${ruleLabel(i.rule_id)}: ${i.message}`))),
  stats(s));

/** @param {State} s */
const okTitle = (s) => (s.edited ? 'Your edits still hold. Pakka.' : 'Your plan is pakka.');

/** @param {State} s */
function okBody(s) {
  const backs = s.rounds - 1;
  const sent = backs > 0 ? ` and sent work back ${backs === 1 ? 'once' : `${backs} times`}` : '';
  return `Devil's Advocate checked every rupee, date and task against 12 rules${sent}.`;
}

/** @param {State} s */
function stats(s) {
  const m = s.meter;
  const source = s.cached ? 'Instant (cached)' : m.source === 'ai' ? 'Gemini' : 'Built-in planner (AI offline)';
  return h('ul', { class: 'stats', 'aria-label': 'Run statistics' },
    h('li', {}, `${s.passed.length}/12 checks passed`),
    h('li', {}, plural(s.rounds, 'review round')),
    h('li', {}, plural(m.ai_calls, 'AI call')),
    m.tokens ? h('li', {}, `${grouped(m.tokens)} tokens`) : null,
    h('li', {}, `${m.seconds.toFixed(1)} s`),
    h('li', {}, source));
}

/**
 * @param {HTMLElement} root
 * @param {State} s
 * @param {(patch: {budget_inr?: number, guests?: number}) => void} onOffer
 */
function drawImpossible(root, s, onOffer) {
  const c = /** @type {NonNullable<State['counter']>} */ (s.counter);
  const stamp = h('div', { class: 'stamp', 'data-tone': 'bad', 'aria-hidden': 'true' }, h('span', {}, 'STOP', h('small', {}, 'CAN’T WORK')));
  render(root, stamp, h('div', {},
    h('h2', { id: 'verdict-title' }, 'This brief can’t work as entered.'),
    h('p', {}, c.message),
    h('p', { class: 'muted' }, 'Devil’s Advocate refused to fake a plan. Pick a fix and the agents re-plan:'),
    h('div', { class: 'offers' },
      h('button', { class: 'offer', type: 'button', onclick: () => onOffer({ budget_inr: c.min_budget_inr }) },
        h('strong', {}, `Raise budget to ${words(c.min_budget_inr)}`), h('span', {}, `${inr(c.min_budget_inr)} for ${grouped(s.brief.guests)} guests`)),
      h('button', { class: 'offer', type: 'button', onclick: () => onOffer({ guests: c.max_guests }) },
        h('strong', {}, `Invite ${grouped(c.max_guests)} guests`), h('span', {}, `Keep your ${words(s.brief.budget_inr)} budget`)),
      h('div', { class: 'offer', role: 'note' },
        h('strong', {}, `Snacks for up to ${grouped(c.snacks_guests)}`), h('span', {}, 'Serve snacks instead of a full meal')))));
}
