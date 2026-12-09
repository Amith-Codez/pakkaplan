// @ts-check
/** Road to the day: every dated milestone, grouped by month, ending on the event day. */
import { h } from '../dom.js';
import { monthOf, relative, tile, todayIST } from '../format.js';
import { section } from './section.js';

const TOPICS = { venue: 'Venue', catering: 'Food', decor: 'Decor', invites: 'Invites', vendors: 'Vendors', logistics: 'Logistics', programme: 'Programme' };

/** @param {string} iso @param {string} title @param {string} tag @param {boolean} [event] */
function row(iso, title, tag, event = false) {
  const t = tile(iso);
  return h('li', { class: 'ms', 'data-event': String(event) },
    h('span', { class: 'date-tile', 'aria-hidden': 'true' }, h('b', {}, t.day), h('span', {}, t.mon)),
    h('div', {}, h('strong', {}, title), h('span', { class: 'tag' }, tag)),
    h('span', { class: 'rel' }, relative(todayIST(), iso)));
}

/** @param {import('../state.js').State} s */
export function timelineSection(s) {
  const topic = Object.fromEntries(s.plan.tasks.map((t) => [t.id, TOPICS[/** @type {'venue'} */ (t.topic)] ?? t.topic]));
  const rows = [...s.plan.milestones]
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .map((m) => ({ iso: m.due_date, el: row(m.due_date, m.title, `${m.task_id} · ${topic[m.task_id] ?? 'Task'}`) }));
  rows.push({ iso: s.brief.event_date, el: row(s.brief.event_date, 'Event day', 'The big day', true) });
  /** @type {Map<string, HTMLElement[]>} */
  const months = new Map();
  for (const r of rows) months.set(monthOf(r.iso), [...(months.get(monthOf(r.iso)) ?? []), r.el]);
  const body = [...months].map(([name, items]) => h('div', { class: 'month' }, h('h4', {}, name), h('ol', { class: 'sheet' }, items)));
  return section('timeline', 'Road to the day', `${s.plan.milestones.length} dated milestones from today to the event, with booking lead times checked.`, body);
}
