// @ts-check
/** Entry point: wires the composer to the streaming agent run and the result area. */
import * as api from './api.js';
import { announce, byId, calm, h, render } from './dom.js';
import { fill, initForm, readBrief } from './form.js';
import { drawResult, initUndoKey, onReplan } from './result/index.js';
import { drawRulebook } from './rules.js';
import { onEvent, resetRoom, stopClock } from './run/room.js';
import { forget, fromPlanEvent, getState, patchState, saved, setState } from './state.js';
import { initTheme } from './theme.js';

/** @type {AbortController | null} */
let running = null;

/** Minimum pause after each event so the run reads like a conversation, even from cache. */
const PACE_MS = { agent: 260, tasks: 520, task_done: 80, review: 700, send_back: 650, revised: 520, repair: 520 };

/** @param {api.StreamEvent} e */
const pause = (e) => new Promise((resolve) => {
  window.setTimeout(resolve, calm() ? 0 : /** @type {Record<string, number>} */ (PACE_MS)[e.type] ?? 0);
});

/** @param {boolean} busy */
function setBusy(busy) {
  /** @type {HTMLButtonElement} */ (byId('go')).disabled = busy;
  byId('go-text').textContent = busy ? 'Agents at work…' : 'Generate plan';
  byId('room').setAttribute('aria-busy', String(busy));
}

/** @param {string} message */
const showError = (message) => { byId('form-error').textContent = message; };

/** @param {api.Brief} brief */
async function plan(brief) {
  running?.abort();
  running = new AbortController();
  showError('');
  setBusy(true);
  resetRoom(brief);
  forget();
  byId('room').hidden = false;
  byId('result').hidden = true;
  byId('room').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
  announce('Planning started. Mastermind is breaking down the work.');
  try {
    let chain = Promise.resolve();
    await api.streamPlan(brief, (e) => { chain = chain.then(() => { handle(brief, e); return pause(e); }); }, running.signal);
    await chain;
    await finish();
  } catch (err) {
    stopClock();
    if (!(err instanceof DOMException && err.name === 'AbortError')) {
      showError(err instanceof Error ? `Couldn't plan: ${err.message}` : "Couldn't reach the planner. Please try again.");
    }
  } finally {
    setBusy(false);
  }
}

/** @param {api.Brief} brief @param {api.StreamEvent} e */
function handle(brief, e) {
  onEvent(e);
  if (e.type === 'plan') setState(fromPlanEvent(brief, e));
  if (e.type === 'error') throw new Error(e.message);
}

async function finish() {
  const s = getState();
  if (!s) return;
  if (s.feasible && !s.approved) {
    const r = await api.check(s.brief, s.plan);
    patchState({ approved: r.approved, passed: r.passed, issues: r.issues });
  }
  show();
  const done = getState();
  announce(done?.feasible ? `Plan ready. ${done.passed.length} of 12 checks passed.` : 'This brief cannot work. Three fixes are offered.');
}

function show() {
  const result = byId('result');
  result.hidden = false;
  drawResult();
  result.focus({ preventScroll: true });
  result.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
}

/** @param {SubmitEvent} ev */
function submit(ev) {
  ev.preventDefault();
  const read = readBrief();
  if ('error' in read) {
    showError(read.error);
    read.field.focus();
    return;
  }
  void plan(read.brief);
}

/** @param {'sample' | 'impossible'} which */
async function useSample(which) {
  try {
    const briefs = await api.samples();
    fill(briefs[which]);
    void plan(briefs[which]);
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Could not load the sample.');
  }
}

async function showMode() {
  const mode = byId('mode');
  try {
    const health = await api.health();
    byId('mode-dot').dataset.on = String(health.ai);
    const backup = health.providers[1] ? h('span', { class: 'long' }, ` · ${health.providers[1]} backup`) : null;
    render(mode, health.ai ? `${health.providers[0]} live` : 'Built-in planner', backup);
  } catch {
    mode.textContent = 'Offline';
  }
}

function offerResume() {
  const last = saved();
  const button = byId('resume');
  if (!last || last.brief.event_date <= new Date().toISOString().slice(0, 10)) return;
  button.hidden = false;
  button.addEventListener('click', () => { setState(last); fill(last.brief); show(); });
}

initTheme();
initForm();
initUndoKey();
drawRulebook();
offerResume();
byId('brief').addEventListener('submit', submit);
byId('brief').addEventListener('keydown', (ev) => {
  if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') /** @type {HTMLFormElement} */ (byId('brief')).requestSubmit();
});
byId('sample').addEventListener('click', () => void useSample('sample'));
byId('impossible').addEventListener('click', () => void useSample('impossible'));
onReplan((patch) => {
  const s = getState();
  if (!s) return;
  const brief = { ...s.brief, ...patch };
  fill(brief);
  void plan(brief);
});
void showMode();
