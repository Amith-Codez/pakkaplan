// @ts-check
/** Messages in the sequence diagram: an agent working (self) or one agent handing work to another. */
import { pairUp, describe } from '../diff.js';
import { byId, calm, h } from '../dom.js';
import { AGENTS } from './heads.js';

/**
 * @typedef {{from: number, to: number, title: string, tone?: string, body?: import('../dom.js').Child | import('../dom.js').Child[], at: string}} Message
 */

/**
 * Add one message and keep it in view.
 * @param {Message} m
 * @returns {HTMLElement} the bubble, so callers can update it later
 */
export function say(m) {
  const lo = Math.min(m.from, m.to);
  const hi = Math.max(m.from, m.to);
  const dir = m.from === m.to ? 'self' : m.from < m.to ? 'ltr' : 'rtl';
  const route = dir === 'self' ? AGENTS[m.from].name : `${AGENTS[m.from].name} → ${AGENTS[m.to].name}`;
  const bubble = h('div', { class: 'bubble' },
    h('p', { class: 'who' }, h('span', {}, route), h('span', { class: 'num' }, m.at)),
    h('p', { class: 'what' }, m.title),
    m.body ?? null);
  const item = h('li', { class: `msg ${dir} col-${lo}-${hi}`, 'data-by': AGENTS[m.from].id, 'data-tone': m.tone ?? '' },
    dir === 'self' ? null : h('span', { class: 'arrow', 'aria-hidden': 'true' }),
    bubble);
  const feed = byId('feed');
  feed.append(item);
  feed.scrollTo({ top: feed.scrollHeight, behavior: calm() ? 'auto' : 'smooth' });
  return bubble;
}

/**
 * The closing row that spans all three columns.
 * @param {string} title @param {string} detail @param {'ok' | 'bad'} tone @param {string} at
 */
export function finish(title, detail, tone, at) {
  const item = h('li', { class: 'msg finish col-0-2', 'data-tone': tone },
    h('div', { class: 'bubble' },
      h('p', { class: 'who' }, h('span', {}, 'All agents'), h('span', { class: 'num' }, at)),
      h('p', { class: 'what' }, title), h('p', {}, detail)));
  byId('feed').append(item);
}

/** @param {string[]} items @param {number} [max] @returns {HTMLElement} */
export function bullets(items, max = 4) {
  const shown = items.slice(0, max).map((t) => h('li', {}, t));
  const more = items.length > max ? h('li', { class: 't' }, `+ ${items.length - max} more`) : null;
  return h('ul', {}, shown, more);
}

/** @param {string[]} removed @param {string[]} added @returns {HTMLElement} */
export function diffList(removed, added) {
  const rows = pairUp(removed, added);
  const shown = rows.slice(0, 4).map((r) => h('li', { class: r.kind === 'removed' ? 'del' : 'add' },
    h('span', { class: 'sr-only' }, `${r.kind}: `), `${r.kind === 'removed' ? '−' : r.kind === 'added' ? '+' : '~'} ${describe(r)}`));
  const more = rows.length > 4 ? h('li', { class: 't' }, `+ ${rows.length - 4} more in the proof section`) : null;
  return h('ul', { class: 'diff', 'aria-label': 'What changed' }, shown, more);
}
