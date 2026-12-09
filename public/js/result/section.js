// @ts-check
/** A plan section card with a heading, a one-line purpose and optional tools. */
import { h } from '../dom.js';

/**
 * @param {string} id @param {string} title @param {string} purpose
 * @param {import('../dom.js').Child | import('../dom.js').Child[]} body
 * @param {HTMLElement | null} [tools]
 */
export const section = (id, title, purpose, body, tools = null) => h('section', { class: 'sec card', id: `sec-${id}`, 'aria-labelledby': `h-${id}` },
  h('div', { class: 'sec-head' }, h('div', {}, h('h3', { id: `h-${id}` }, title), h('p', {}, purpose)), tools),
  body);
