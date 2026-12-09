// @ts-check
/** The run console: turns stream events into the live sequence diagram, checks and clock. */
import { announce, byId, h, render } from '../dom.js';
import { grouped, words } from '../format.js';
import { eventName, packageNames } from '../labels.js';
import { drawRules, ruleLabel } from '../rules.js';
import { drawHeads, finishHeads, focusHead } from './heads.js';
import { bullets, diffList, finish, say } from './seq.js';


/** @typedef {import('../api.js').StreamEvent} StreamEvent */
/** @typedef {import('../api.js').Brief} Brief */

/** @type {{started: number, tick: number, total: number, done: number, work: HTMLElement | null}} */
const run = { started: 0, tick: 0, total: 0, done: 0, work: null };

const at = () => `+${((performance.now() - run.started) / 1000).toFixed(1)}s`;
const named = packageNames;
/** @param {string} text */
const status = (text) => { byId('room-status').textContent = text; };

/** @param {Brief} brief Reset the console for a new run and start the clock. */
export function resetRoom(brief) {
  Object.assign(run, { started: performance.now(), total: 0, done: 0, work: null });
  drawHeads();
  render(byId('feed'));
  drawRules(null);
  byId('run-id').textContent = `pakkaplan · ${eventName(brief.event_type)} · ${grouped(brief.guests)} guests · ${words(brief.budget_inr)}`;
  window.clearInterval(run.tick);
  run.tick = window.setInterval(() => { byId('run-clock').textContent = `${((performance.now() - run.started) / 1000).toFixed(1)} s`; }, 100);
}

/** Stop the clock (run finished or failed). */
export const stopClock = () => window.clearInterval(run.tick);

/** @param {StreamEvent} e */
function onAgent(e) {
  focusHead(e.agent);
  const round = e.round ?? 1;
  if (e.agent === 'mastermind') {
    status('Mastermind is breaking down the work');
    say({ from: 0, to: 0, title: 'Reading the brief', body: h('p', {}, 'Splitting the event into tasks for three work packages.'), at: at() });
  } else if (e.agent === 'workhorse') {
    status(`Round ${round} · Workhorse is working`);
    const title = round === 1 ? 'Working on all three packages at once' : 'Fixing only what was sent back';
    run.work = say({ from: 1, to: 1, title, body: round === 1 ? h('p', { class: 'progress-line' }, `0 of ${run.total} tasks done`) : null, at: at() });
  } else {
    status(`Round ${round} · Devil's Advocate is checking`);
    say({ from: 1, to: 2, title: `Round ${round}: submitted for review`, at: at() });
  }
}

/** @param {StreamEvent} e */
function onTasks(e) {
  run.total = e.tasks.length;
  /** @type {Record<string, number>} */
  const counts = {};
  for (const t of e.tasks) counts[t.package] = (counts[t.package] ?? 0) + 1;
  const split = Object.entries(counts).map(([p, n]) => `${n} ${named([p]).toLowerCase()}`).join(' · ');
  const list = h('details', {}, h('summary', {}, 'Show tasks'), bullets(e.tasks.map((/** @type {any} */ t) => `${t.id} · ${t.title}`), 12));
  say({ from: 0, to: 1, title: `Assigned ${e.tasks.length} tasks`, body: [h('p', {}, split), list], at: at() });
  announce(`Mastermind assigned ${e.tasks.length} tasks to Workhorse.`);
}

/** @param {StreamEvent} e */
function onReview(e) {
  drawRules(e.passed, true);
  const n = e.issues.length;
  const title = e.approved ? `${e.passed.length}/12 checks passed · approved` : `${n} ${n === 1 ? 'problem' : 'problems'} found`;
  const body = n ? bullets(e.issues.map((/** @type {any} */ i) => `${ruleLabel(i.rule_id)}: ${i.message}`)) : null;
  say({ from: 2, to: 2, title, tone: e.approved ? 'ok' : 'bad', body, at: at() });
  announce(e.approved ? `Round ${e.round}: approved.` : `Round ${e.round}: ${n} problems found.`);
}

/** @param {StreamEvent} e */
function onSendBack(e) {
  say({ from: 2, to: 1, tone: 'back', title: `↩ Sent back: ${named(e.packages)}`, body: h('p', {}, 'Everything else stays exactly as it is.'), at: at() });
  announce(`Devil's Advocate sent ${named(e.packages)} back to Workhorse.`);
}

/** @param {StreamEvent} e */
function onRevised(e) {
  for (const c of e.changes) {
    say({ from: 1, to: 1, title: `${named([c.package])} revised: ${c.removed.length} out, ${c.added.length} in`, body: diffList(c.removed, c.added), at: at() });
  }
}

/** @param {StreamEvent} e */
function onRepair(e) {
  drawRules(e.passed, true);
  say({ from: 2, to: 2, title: 'Two send-backs used: fixed the rest in code', body: h('p', {}, 'Every code fix is listed in the proof section.'), at: at() });
}

/** @param {StreamEvent} e */
function onPlan(e) {
  stopClock();
  finishHeads(e.agents ?? {});
  const rounds = `${e.rounds} review round${e.rounds === 1 ? '' : 's'}`;
  if (e.feasible) finish(`Verified · ${e.passed.length}/12 checks`, `${rounds} · ${e.meter.ai_calls} AI calls · ${e.meter.seconds.toFixed(1)} s on the server`, 'ok', at());
  else finish("This brief can't work as entered", 'Devil\'s Advocate refused to fake a plan. Three honest options are ready below.', 'bad', at());
  status(e.feasible ? `Done · ${rounds}` : 'Stopped · options ready');
}

/** @type {Record<string, (e: StreamEvent) => void>} */
const HANDLERS = {
  agent: onAgent,
  tasks: onTasks,
  task_done: () => {
    run.done += 1;
    const line = run.work?.querySelector('.progress-line');
    if (line) line.textContent = `${run.done} of ${run.total} tasks done`;
  },
  review: onReview,
  send_back: onSendBack,
  revised: onRevised,
  repair: onRepair,
  plan: onPlan,
};

/** @param {StreamEvent} event */
export function onEvent(event) {
  HANDLERS[event.type]?.(event);
}

