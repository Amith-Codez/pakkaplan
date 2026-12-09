// @ts-check
/** Tiny safe DOM helpers. Text is always set as text, never parsed as HTML. */

/**
 * @typedef {string | number | Node | null | undefined | false} Child
 * @typedef {Record<string, string | number | boolean | EventListener | undefined>} Attrs
 */

/**
 * Create an element with attributes, listeners (keys starting "on") and children.
 * @param {string} tag
 * @param {Attrs} [attrs]
 * @param {...(Child | Child[])} children
 * @returns {HTMLElement}
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) setAttr(el, key, value);
  append(el, children.flat());
  return el;
}

/**
 * Set one attribute or listener; undefined and false mean "leave it off".
 * @param {HTMLElement} el
 * @param {string} key
 * @param {Attrs[string]} value
 */
function setAttr(el, key, value) {
  if (value === undefined || value === false) return;
  if (typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
  else if (key === 'class') el.className = String(value);
  else el.setAttribute(key, value === true ? '' : String(value));
}

/**
 * Append children, turning strings and numbers into text nodes.
 * @param {HTMLElement} el
 * @param {Child[]} children
 */
export function append(el, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    el.append(typeof child === 'object' ? child : document.createTextNode(String(child)));
  }
}

/**
 * Replace everything inside an element.
 * @param {HTMLElement} el
 * @param {...(Child | Child[])} children
 */
export function render(el, ...children) {
  el.replaceChildren();
  append(el, children.flat());
}

/**
 * Get a required element by id.
 * @template {HTMLElement} T
 * @param {string} id
 * @returns {T}
 */
export function byId(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return /** @type {T} */ (el);
}

/**
 * Say something to screen-reader users without moving focus.
 * @param {string} message
 */
export function announce(message) {
  const live = byId('announcer');
  live.textContent = '';
  window.setTimeout(() => { live.textContent = message; }, 50);
}
