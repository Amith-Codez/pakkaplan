// @ts-check
/** Accessible tabs (WAI-ARIA pattern): arrow keys, Home and End move between tabs. */
import { h } from '../dom.js';

/**
 * @typedef {{id: string, label: string, count?: number, panel: HTMLElement}} TabSpec
 */

/**
 * Build a tab list and panels. The selected tab survives re-renders via `selected`.
 * @param {TabSpec[]} specs
 * @param {string} selected
 * @param {(id: string) => void} onSelect
 * @returns {HTMLElement[]}
 */
export function tabs(specs, selected, onSelect) {
  const buttons = specs.map((s) => h('button', {
    class: 'tab', role: 'tab', type: 'button', id: `tab-${s.id}`,
    'aria-selected': String(s.id === selected), 'aria-controls': `panel-${s.id}`,
    tabindex: s.id === selected ? '0' : '-1',
    onclick: () => onSelect(s.id),
  }, s.label, s.count === undefined ? null : h('span', { class: 'count' }, String(s.count))));
  const list = h('div', { class: 'tablist', role: 'tablist', 'aria-label': 'Plan sections' }, buttons);
  list.addEventListener('keydown', (ev) => move(ev, specs, selected, onSelect));
  const panels = specs.map((s) => {
    const panel = h('div', { class: 'tabpanel', role: 'tabpanel', id: `panel-${s.id}`, 'aria-labelledby': `tab-${s.id}`, tabindex: '0' }, s.panel);
    panel.hidden = s.id !== selected;
    return panel;
  });
  return [list, ...panels];
}

/**
 * @param {KeyboardEvent} ev @param {TabSpec[]} specs @param {string} selected @param {(id: string) => void} onSelect
 */
function move(ev, specs, selected, onSelect) {
  const i = specs.findIndex((s) => s.id === selected);
  const last = specs.length - 1;
  /** @type {Record<string, number>} */
  const next = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last };
  if (!(ev.key in next)) return;
  ev.preventDefault();
  const id = specs[next[ev.key]].id;
  onSelect(id);
  window.requestAnimationFrame(() => document.getElementById(`tab-${id}`)?.focus());
}
