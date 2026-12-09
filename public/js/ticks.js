// @ts-check
/** Ticked-off to-dos, saved on this device only and keyed by the event so plans don't mix. */

const KEY = 'pakkaplan.ticks.v1';

/** @returns {Record<string, boolean>} */
function load() {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}

/** @type {Record<string, boolean>} */
const ticks = load();
/** @type {Map<string, () => void>} */
const listeners = new Map();

/** @param {import('./api.js').Brief} brief @param {string} text */
export const tickKey = (brief, text) => `${brief.event_type}|${brief.event_date}|${text}`;

/** @param {string} key */
export const isTicked = (key) => Boolean(ticks[key]);

/** @param {string} key @param {boolean} on */
export function setTick(key, on) {
  ticks[key] = on;
  try { localStorage.setItem(KEY, JSON.stringify(ticks)); } catch { /* kept for this visit only */ }
  listeners.forEach((fn) => fn());
}

/** @param {string} name @param {() => void} fn Call fn whenever any tick changes (one listener per name). */
export const onTicks = (name, fn) => { listeners.set(name, fn); };
