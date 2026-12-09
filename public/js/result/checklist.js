// @ts-check
/** The checklist: to-dos grouped by task, tickable, with a live progress bar. */
import { h, svg } from '../dom.js';
import { isTicked, onTicks, tickKey } from '../ticks.js';
import { todoRow } from './next.js';
import { section } from './section.js';

const W = 280;

/** @param {import('../state.js').State} s */
export function checklistSection(s) {
  const fill = svg('rect', { class: 'fill', height: 6, rx: 3, width: 0 });
  const label = h('span', { class: 'num' });
  const update = () => {
    const done = s.plan.checklist.filter((c) => isTicked(tickKey(s.brief, c.text))).length;
    const total = s.plan.checklist.length || 1;
    fill.setAttribute('width', String((done / total) * W));
    label.textContent = `${done} of ${s.plan.checklist.length} done`;
  };
  onTicks('checklist', update);
  update();
  const groups = s.plan.tasks.map((t) => {
    const items = s.plan.checklist.filter((c) => c.task_id === t.id).sort((a, b) => a.due_date.localeCompare(b.due_date));
    if (!items.length) return null;
    return h('div', { class: 'group' }, h('h4', {}, h('span', { class: 'mono' }, t.id), t.title),
      h('ul', { class: 'todo' }, items.map((c) => todoRow(s, { text: c.text, due: c.due_date }))));
  });
  const progress = h('div', { class: 'progress' },
    svg('svg', { viewBox: `0 0 ${W} 6`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, svg('rect', { class: 'track', width: W, height: 6, rx: 3 }), fill),
    label);
  return section('checklist', 'Checklist', `${s.plan.checklist.length} concrete steps, one group per task. Ticks are saved on this device only.`, [progress, ...groups]);
}
