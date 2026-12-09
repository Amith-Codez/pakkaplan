// @ts-check
/** Schedule tab: dated milestones as a countdown timeline, then the event-day run sheet. */
import { h } from '../dom.js';
import { daysBetween, shortDay, todayIST } from '../format.js';

/** @typedef {import('../api.js').Plan} Plan @typedef {import('../api.js').Brief} Brief */

/** @param {Plan} plan @param {Brief} brief */
export function schedulePanel(plan, brief) {
  const topic = Object.fromEntries(plan.tasks.map((t) => [t.id, t.topic]));
  const today = todayIST();
  const marks = [...plan.milestones].sort((a, b) => a.due_date.localeCompare(b.due_date));
  return h('div', {},
    h('h3', { class: 'panel-title' }, 'Before the day'),
    h('ol', { class: 'timeline' },
      marks.map((m) => h('li', { 'data-topic': topic[m.task_id] ?? '' },
        h('span', { class: 'when' }, `${shortDay(m.due_date)} · ${countdown(today, m.due_date)}`),
        h('strong', {}, m.title))),
      h('li', { 'data-topic': 'event' },
        h('span', { class: 'when' }, `${shortDay(brief.event_date)} · ${countdown(today, brief.event_date)}`),
        h('strong', {}, 'Event day'))),
    h('h3', { class: 'panel-title' }, 'On the day'),
    h('table', { class: 'sheet' },
      h('caption', { class: 'sr-only' }, 'Event-day run sheet'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Time'), h('th', { scope: 'col' }, 'What happens'))),
      h('tbody', {}, plan.run_sheet.map((s) => h('tr', {}, h('td', {}, `${s.start}–${s.end}`), h('td', {}, s.title))))));
}

/** @param {string} today @param {string} iso */
function countdown(today, iso) {
  const d = daysBetween(today, iso);
  if (d <= 0) return 'today';
  return d === 1 ? 'tomorrow' : `in ${d} days`;
}
