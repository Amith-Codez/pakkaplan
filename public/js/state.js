// @ts-check
/** The single source of truth for the current plan and its latest check. */

/**
 * @typedef {import('./api.js').Brief} Brief
 * @typedef {import('./api.js').Plan} Plan
 * @typedef {import('./api.js').Issue} Issue
 * @typedef {import('./api.js').CounterOffer} CounterOffer
 * @typedef {{ai_calls: number, tokens: number, seconds: number, source: string}} Meter
 * @typedef {{round: number, rule_id: string, package: string, message: string, source: string, outcome: string}} AuditRow
 * @typedef {{
 *   brief: Brief, plan: Plan, meter: Meter, audit: AuditRow[], rounds: number, cached: boolean,
 *   approved: boolean, passed: string[], issues: Issue[], feasible: boolean,
 *   counter: CounterOffer | null, edited: boolean, fallbacks: string[]
 * }} State
 */

/** @type {State | null} */
let current = null;
/** @type {Set<(s: State) => void>} */
const listeners = new Set();

/** @returns {State | null} */
export const getState = () => current;

/** @param {State} next */
export function setState(next) {
  current = next;
  listeners.forEach((fn) => fn(next));
}

/** @param {Partial<State>} patch */
export function patchState(patch) {
  if (current) setState({ ...current, ...patch });
}

/** @param {(s: State) => void} fn */
export const subscribe = (fn) => listeners.add(fn);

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
  };
}
