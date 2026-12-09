// @ts-check
/** An impossible brief: an honest refusal and three one-click ways forward. */
import { h, render } from '../dom.js';
import { grouped, inr, words } from '../format.js';

/** @typedef {import('../state.js').State} State */

/**
 * @param {HTMLElement} root @param {State} s
 * @param {(patch: {budget_inr?: number, guests?: number}) => void} onOffer
 */
export function drawImpossible(root, s, onOffer) {
  const c = /** @type {NonNullable<State['counter']>} */ (s.counter);
  render(root,
    h('div', { class: 'summary' }, h('div', {},
      h('p', { class: 'badge', 'data-tone': 'bad' }, '✕ Stopped before planning'),
      h('h2', { id: 'verdict-title' }, 'This brief can’t work as entered.'),
      h('p', { class: 'meta' }, c.message))),
    h('p', { class: 'muted' }, 'Devil’s Advocate refused to fake a plan. Pick one and the agents re-plan in seconds:'),
    h('div', { class: 'offers' },
      h('button', { class: 'offer', type: 'button', onclick: () => onOffer({ budget_inr: c.min_budget_inr }) },
        h('span', { class: 'tile', 'data-agent': 'mastermind', 'aria-hidden': 'true' }, '₹'),
        h('b', {}, `Raise budget to ${words(c.min_budget_inr)}`), h('span', {}, `${inr(c.min_budget_inr)} feeds all ${grouped(s.brief.guests)} guests.`),
        h('span', { class: 'go-on', 'aria-hidden': 'true' }, 'Re-plan with this →')),
      h('button', { class: 'offer', type: 'button', onclick: () => onOffer({ guests: c.max_guests }) },
        h('span', { class: 'tile', 'data-agent': 'workhorse', 'aria-hidden': 'true' }, '#'),
        h('b', {}, `Invite ${grouped(c.max_guests)} guests`), h('span', {}, `Keep your ${words(s.brief.budget_inr)} budget.`),
        h('span', { class: 'go-on', 'aria-hidden': 'true' }, 'Re-plan with this →')),
      h('div', { class: 'offer', role: 'note' },
        h('span', { class: 'tile', 'data-agent': 'devils_advocate', 'aria-hidden': 'true' }, '◐'),
        h('b', {}, `Snacks for up to ${grouped(c.snacks_guests)}`), h('span', {}, 'Serve snacks and drinks instead of a full meal.'))));
}
