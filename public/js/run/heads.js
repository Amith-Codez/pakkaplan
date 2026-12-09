// @ts-check
/** The three agent column heads in the run console: state and, at the end, what each one spent. */
import { byId, h, render } from '../dom.js';
import { grouped } from '../format.js';

export const AGENTS = [
  { id: 'mastermind', name: 'Mastermind', role: 'Breaks down and assigns', mark: 'M' },
  { id: 'workhorse', name: 'Workhorse', role: 'Completes each step', mark: 'W' },
  { id: 'devils_advocate', name: "Devil's Advocate", role: 'Checks and sends back', mark: 'D' },
];

/** @param {string} id @returns {number} column index of an agent */
export const column = (id) => Math.max(0, AGENTS.findIndex((a) => a.id === id));

/** Draw the heads, all waiting. */
export function drawHeads() {
  render(byId('agents'), AGENTS.map((a) => h('li', { class: 'head', 'data-agent': a.id, 'data-state': 'waiting', id: `head-${a.id}` },
    h('span', { class: 'tile', 'data-agent': a.id, 'aria-hidden': 'true' }, a.mark),
    h('h3', {}, a.name),
    h('p', { class: 'role' }, a.role),
    h('p', { class: 'state' }, 'Waiting'),
    h('p', { class: 'stats' }))));
}

/** @param {string} id @param {'waiting' | 'working' | 'done'} state */
function setHead(id, state) {
  const head = byId(`head-${id}`);
  head.dataset.state = state;
  const label = head.querySelector('.state');
  if (label) label.textContent = state === 'working' ? 'Working' : state === 'done' ? 'Done' : 'Waiting';
}

/** @param {string} working the agent now working; any other working agent is done */
export function focusHead(working) {
  for (const a of AGENTS) {
    if (a.id === working) setHead(a.id, 'working');
    else if (byId(`head-${a.id}`).dataset.state === 'working') setHead(a.id, 'done');
  }
}

/** @param {Record<string, import('../state.js').AgentStat>} stats */
export function finishHeads(stats) {
  for (const a of AGENTS) {
    setHead(a.id, 'done');
    const s = stats[a.id];
    const line = byId(`head-${a.id}`).querySelector('.stats');
    if (!line || !s) continue;
    const spend = s.calls ? `${s.calls} call${s.calls === 1 ? '' : 's'} · ${grouped(s.tokens)} tok` : 'no AI call';
    line.textContent = `${spend} · ${s.seconds.toFixed(1)} s · ${s.provider}`;
  }
}
