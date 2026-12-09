// @ts-check
/** Calls to the PakkaPlan API. Planning streams NDJSON; everything else is plain JSON. */

/**
 * @typedef {{event_type: string, event_date: string, budget_inr: number, guests: number}} Brief
 * @typedef {{rule_id: string, package: string, message: string, source: string}} Issue
 * @typedef {{id: string, title: string, package: string, topic: string, due_date: string, acceptance: string}} Task
 * @typedef {{task_id: string, title: string, due_date: string}} Milestone
 * @typedef {{task_id: string, start: string, end: string, title: string}} Slot
 * @typedef {{task_id: string, category: string, amount_inr: number, why: string}} BudgetLine
 * @typedef {{task_id: string, text: string, due_date: string}} ChecklistItem
 * @typedef {{tasks: Task[], milestones: Milestone[], run_sheet: Slot[], budget: BudgetLine[], checklist: ChecklistItem[]}} Plan
 * @typedef {{min_budget_inr: number, max_guests: number, snacks_guests: number, message: string}} CounterOffer
 * @typedef {{approved: boolean, issues: Issue[], passed: string[], counter_offer: CounterOffer | null}} CheckResult
 * @typedef {Record<string, any>} StreamEvent
 */

export class ApiError extends Error {}

/**
 * POST JSON and return the parsed body, turning API errors into readable messages.
 * @param {string} path
 * @param {unknown} body
 * @returns {Promise<any>}
 */
async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return readJson(res);
}

/** @param {Response} res */
async function readJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data?.error?.message ?? `Request failed (${res.status})`);
  return data;
}

/**
 * Stream a planning run, calling onEvent for every line the server sends.
 * @param {Brief} brief
 * @param {(event: StreamEvent) => void} onEvent
 * @param {AbortSignal} signal
 */
export async function streamPlan(brief, onEvent, signal) {
  const res = await fetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(brief),
    signal,
  });
  if (!res.ok || !res.body) return void (await readJson(res));
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    lines.filter(Boolean).forEach((line) => onEvent(JSON.parse(line)));
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer));
}

/** @param {Brief} brief @param {Plan} plan @returns {Promise<CheckResult>} */
export const check = (brief, plan) => post('/api/check', { brief, plan });

/** @param {Brief} brief @param {Plan} plan @returns {Promise<CheckResult & {plan: Plan}>} */
export const rebalance = (brief, plan) => post('/api/rebalance', { brief, plan });

/**
 * @param {Brief} brief @param {Plan} plan @param {string} stress
 * @returns {Promise<CheckResult & {brief: Brief, plan: Plan}>}
 */
export const stress = (brief, plan, stress) => post('/api/stress', { brief, plan, stress });

/** @returns {Promise<{sample: Brief, impossible: Brief}>} */
export const samples = () => fetch('/api/samples').then(readJson);

/** @returns {Promise<{ai: boolean, providers: string[], rules: number, today_ist: string}>} */
export const health = () => fetch('/api/health').then(readJson);
