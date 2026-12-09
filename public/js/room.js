// @ts-check
/** The agent room: three agent cards, a live feed and the rule grid, driven by stream events. */
import { announce, byId, h, render } from './dom.js';
import { drawRules, ruleLabel } from './rules.js';

const AGENTS = [
  { id: 'mastermind', name: 'Mastermind', role: 'Breaks down and assigns the work', mark: 'M' },
  { id: 'workhorse', name: 'Workhorse', role: 'Completes each step', mark: 'W' },
  { id: 'devils_advocate', name: "Devil's Advocate", role: 'Checks for mistakes, sends work back', mark: 'D' },
];
const PACKAGE_NAMES = { schedule: 'Schedule', budget: 'Budget', checklist: 'Checklist' };

/** @typedef {import('./api.js').StreamEvent} StreamEvent */

/** @type {HTMLElement | null} */
let workList = null;
/** @type {Record<string, string>} */
let titles = {};

/** Reset the room for a new run. */
export function resetRoom() {
  workList = null;
  titles = {};
  render(byId('agents'), AGENTS.map((a) => h('li', { class: 'agent', 'data-agent': a.id, 'data-state': 'waiting', id: `agent-${a.id}` },
    h('div', { class: 'agent-top' },
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, a.mark),
      h('div', {}, h('h3', {}, a.name), h('p', { class: 'role' }, a.role))),
    h('p', { class: 'state' }, 'Waiting'))));
  render(byId('feed'));
  drawRules(byId('rules'), null);
  byId('room-status').textContent = '';
}

/** @param {string} agent @param {string} state @param {string} text */
function setAgent(agent, state, text) {
  const card = byId(`agent-${agent}`);
  card.dataset.state = state;
  const label = card.querySelector('.state');
  if (label) label.textContent = text;
}

/** @param {string} working */
function focusAgent(working) {
  for (const a of AGENTS) {
    const card = byId(`agent-${a.id}`);
    if (a.id === working) setAgent(a.id, 'working', 'Working…');
    else if (card.dataset.state === 'working') setAgent(a.id, 'done', 'Done');
  }
}

/**
 * Add one line to the feed.
 * @param {string} agent @param {string} text @param {string[]} [items] @param {string} [tone]
 * @returns {HTMLElement} the item's list, for later updates
 */
function feed(agent, text, items = [], tone = '') {
  const list = h('ul', {}, items.map((i) => h('li', {}, i)));
  const mark = AGENTS.find((a) => a.id === agent)?.mark ?? '•';
  const item = h('li', { class: 'feed-item', 'data-agent': agent, 'data-tone': tone },
    h('span', { class: 'dot', 'aria-hidden': 'true' }, mark),
    h('div', {}, h('p', {}, text), items.length || agent === 'workhorse' ? list : null));
  byId('feed').append(item);
  item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  return list;
}

/** @param {StreamEvent} e */
function onTasks(e) {
  /** @type {Record<string, number>} */
  const counts = {};
  for (const t of e.tasks) {
    titles[t.id] = t.title;
    counts[t.package] = (counts[t.package] ?? 0) + 1;
  }
  const split = Object.entries(counts).map(([p, n]) => `${n} ${PACKAGE_NAMES[/** @type {'budget'} */ (p)] ?? p}`).join(', ');
  feed('mastermind', `Broke the event into ${e.tasks.length} tasks (${split}) and assigned them to Workhorse.`,
    e.tasks.map((/** @type {any} */ t) => `${t.id} · ${t.title}`));
  announce(`Mastermind assigned ${e.tasks.length} tasks.`);
}

/** @param {StreamEvent} e */
function onReview(e) {
  drawRules(byId('rules'), e.passed, true);
  if (e.approved) {
    feed('devils_advocate', `Round ${e.round}: all 12 checks passed. Approved.`);
    announce(`Round ${e.round}: Devil's Advocate approved the plan.`);
    return;
  }
  const lines = e.issues.map((/** @type {any} */ i) => `${ruleLabel(i.rule_id)}: ${i.message}`);
  feed('devils_advocate', `Round ${e.round}: found ${e.issues.length} ${e.issues.length === 1 ? 'mistake' : 'mistakes'}.`, lines, 'back');
  announce(`Round ${e.round}: Devil's Advocate found ${e.issues.length} mistakes.`);
}

/** @type {Record<string, (e: StreamEvent) => void>} */
const HANDLERS = {
  agent: (e) => {
    focusAgent(e.agent);
    if (e.agent === 'workhorse') workList = feed('workhorse', e.round > 1 ? `Round ${e.round}: fixing the work sent back.` : 'Working on all three packages at once.');
  },
  tasks: onTasks,
  task_done: (e) => workList?.append(h('li', {}, `✓ ${e.task_id} · ${titles[e.task_id] ?? ''}`)),
  review: onReview,
  send_back: (e) => feed('devils_advocate', `Sent ${e.packages.map((/** @type {'budget'} */ p) => PACKAGE_NAMES[p]).join(' and ')} back to Workhorse. Everything else stays.`, [], 'back'),
  repair: (e) => { drawRules(byId('rules'), e.passed, true); feed('system', 'Two send-backs used. Code repair fixed what was left, and every fix is listed in the audit.'); },
  plan: () => { for (const a of AGENTS) setAgent(a.id, 'done', 'Done'); },
};

/** @param {StreamEvent} event */
export function onEvent(event) {
  HANDLERS[event.type]?.(event);
}
