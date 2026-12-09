// @ts-check
/** The sticky section nav, highlighting the section in view. */
import { h, render } from '../dom.js';

/** @type {IntersectionObserver | null} */
let watcher = null;

/**
 * @param {HTMLElement} nav
 * @param {{id: string, label: string, count?: number}[]} items
 */
export function drawToc(nav, items) {
  const links = items.map((i) => h('a', { href: `#sec-${i.id}`, 'data-id': i.id }, i.label, i.count === undefined ? null : h('span', { class: 'n' }, String(i.count))));
  render(nav, h('p', { class: 'kicker' }, 'Your plan'), links);
  watcher?.disconnect();
  watcher = new IntersectionObserver((entries) => {
    const seen = entries.filter((e) => e.isIntersecting).map((e) => e.target.id.replace('sec-', ''));
    if (!seen.length) return;
    for (const a of links) a.setAttribute('aria-current', String(a.dataset.id === seen[0]));
  }, { rootMargin: '-20% 0px -60% 0px' });
  for (const i of items) {
    const target = document.getElementById(`sec-${i.id}`);
    if (target) watcher.observe(target);
  }
  links[0]?.setAttribute('aria-current', 'true');
}
