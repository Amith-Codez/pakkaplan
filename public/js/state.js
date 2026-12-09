// @ts-check
/** The single source of truth for the current plan, its latest check, undo history and resume. */

/**
 * @typedef {import('./api.js').Brief} Brief
 * @typedef {import('./api.js').Plan} Plan
 * @typedef {import('./api.js').Issue} Issue
 * @typedef {import('./api.js').CounterOffer} CounterOffer
 * @typedef {{ai_calls: number, tokens: number, seconds: number, source: string}} Meter
 * @typedef {{round: number, rule_id: string, package: string, message: string, source: string, outcome: string}} AuditRow
 * @typedef {{round: number, package: string, by: string, removed: string[], added: string[]}} Change
 * @typedef {{calls: number, tokens: number, seconds: number, provider: string, fallbacks: number}} AgentStat
 * @typedef {{
 *   brief: Brief, plan: Plan, meter: Meter, audit: AuditRow[], rounds: number, cached: boolean,
 *   approved: boolean, passed: string[], issues: Issue[], feasible: boolean,
 *   counter: CounterOffer | null, edited: boolean, fallbacks: string[],
 *   changes: Change[], agents: Record<string, AgentStat>
 * }} State
 */

const KEY = 'pakkaplan.last.v2';
const MAX_UNDO = 30;

/** @type {State | null} */
let current = null;
/** @type {Plan[]} */
let history = [];

/** @returns {State | null} */
export const getState = () => current;

/** @param {State} next */
export function setState(next) {
  current = next;
  persist(next);
}

/** @param {Partial<State>} patch */
export function patchState(patch) {
  if (current) setState({ ...current, ...patch });
}

/** Remember the current plan so the next edit can be undone. */
export function remember() {
  if (!current) return;
  history = [...history.slice(-(MAX_UNDO - 1)), current.plan];
}

/** @returns {boolean} whether an edit was undone */
export function undo() {
  const plan = history.at(-1);
  if (!plan || !current) return false;
  history = history.slice(0, -1);
  setState({ ...current, plan, edited: true });
  return true;
}

/** Forget undo history (a new plan was made). */
export const forget = () => { history = []; };

/** @param {State} s */
function persist(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked: resume just won't be offered */ }
}

/** @returns {State | null} the last plan saved on this device */
export function saved() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return s && s.plan && s.brief ? s : null;
  } catch {
    return null;
  }
}

/**
 * Build state from the final "plan" stream event.
 * @param {Brief} brief
 * @param {Record<string, any>} e
 * @returns {State}
 */
export function fromPlanEvent(brief, e) {
  return {
    brief, plan: e.plan, meter: e.meter, audit: e.audit, rounds: e.rounds, cached: Boolean(e.cached),
    approved: e.feasible && e.passed.length === 12, passed: e.passed, issues: [],
    feasible: e.feasible, counter: e.counter_offer, edited: false, fallbacks: e.fallbacks ?? [],
    changes: e.changes ?? [], agents: e.agents ?? {},
  };
}
