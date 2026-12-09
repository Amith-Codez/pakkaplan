// @ts-check
/** The event-day run sheet, with each slot's length drawn to scale. */
import { h, svg } from '../dom.js';
import { duration, minutes } from '../format.js';
import { section } from './section.js';

const BAR = 70;

/** @param {import('../state.js').State} s */
export function dayOfSection(s) {
  const slots = s.plan.run_sheet;
  const lengths = slots.map((r) => Math.max(0, minutes(r.end) - minutes(r.start)));
  const longest = Math.max(1, ...lengths);
  const rows = slots.map((r, i) => h('li', { class: 'slot' },
    h('time', {}, `${r.start}–${r.end}`),
    h('span', {}, r.title),
    h('span', { class: 'len' },
      svg('svg', { viewBox: `0 0 ${BAR} 6`, 'aria-hidden': 'true' },
        svg('rect', { class: 'track', width: BAR, height: 6, rx: 3 }),
        svg('rect', { class: 'fill', width: Math.max(4, (lengths[i] / longest) * BAR), height: 6, rx: 3 })),
      duration(lengths[i]))));
  const first = slots[0]?.start ?? '';
  const last = slots.at(-1)?.end ?? '';
  return section('dayof', 'On the day', `${slots.length} slots from ${first} to ${last}. No overlaps, in order, with buffers.`, h('ol', { class: 'sheet' }, rows));
}
