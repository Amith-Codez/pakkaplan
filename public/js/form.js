// @ts-check
/** The one-sentence brief form: defaults, live hints, validation and samples. */
import { byId } from './dom.js';
import { addDays, day, daysBetween, grouped, inr, parseRupees, todayIST, words } from './format.js';

const MAX_BUDGET = 100000000;
const MIN_BUDGET = 1000;
const MAX_GUESTS = 5000;
const MAX_DAYS = 730;

/** @typedef {import('./api.js').Brief} Brief */

const el = {
  type: () => byId('event_type'),
  date: () => /** @type {HTMLInputElement} */ (byId('event_date')),
  guests: () => /** @type {HTMLInputElement} */ (byId('guests')),
  budget: () => /** @type {HTMLInputElement} */ (byId('budget_inr')),
};

/** Fill sensible defaults and wire the live hints. */
export function initForm() {
  const today = todayIST();
  el.date().min = addDays(today, 1);
  el.date().max = addDays(today, MAX_DAYS);
  fill({ event_type: 'wedding', event_date: addDays(today, 60), guests: 150, budget_inr: 800000 });
  for (const input of [el.date(), el.guests(), el.budget()]) input.addEventListener('input', updateHints);
  el.budget().addEventListener('blur', () => {
    const n = parseRupees(el.budget().value);
    if (n !== null) el.budget().value = grouped(n);
  });
}

/** @param {Brief} brief */
export function fill(brief) {
  /** @type {HTMLSelectElement} */ (el.type()).value = brief.event_type;
  el.date().value = brief.event_date;
  el.guests().value = String(brief.guests);
  el.budget().value = grouped(brief.budget_inr);
  updateHints();
}

/** @param {string} id @param {string} text @param {string} [tone] */
function hint(id, text, tone = '') {
  const node = byId(id);
  node.textContent = text;
  node.dataset.tone = tone;
}

function updateHints() {
  const days = el.date().value ? daysBetween(todayIST(), el.date().value) : NaN;
  hint('date-hint', Number.isFinite(days) ? `${day(el.date().value)} · ${days} days from today` : '');
  const guests = Number(el.guests().value);
  hint('guest-hint', guests > 0 ? `${grouped(guests)} guests` : '');
  budgetHint(parseRupees(el.budget().value), guests);
}

/** @param {number | null} budget @param {number} guests */
function budgetHint(budget, guests) {
  if (!budget) return hint('budget-hint', '');
  if (!(guests > 0)) return hint('budget-hint', words(budget));
  const each = Math.floor(budget / guests);
  hint('budget-hint', `${words(budget)} · ${inr(each)} per guest`, each < 300 ? 'warn' : '');
}

/**
 * Read and validate the form. Returns the brief or an error message, and marks bad fields.
 * @returns {{brief: Brief} | {error: string, field: HTMLElement}}
 */
export function readBrief() {
  const today = todayIST();
  const date = el.date().value;
  const guests = Number(el.guests().value);
  const budget = parseRupees(el.budget().value) ?? 0;
  [el.date(), el.guests(), el.budget()].forEach((x) => x.removeAttribute('aria-invalid'));
  const checks = [
    { ok: Boolean(date) && date > today && daysBetween(today, date) <= MAX_DAYS, field: el.date(),
      error: 'Pick an event date from tomorrow up to two years ahead.' },
    { ok: Number.isInteger(guests) && guests >= 1 && guests <= MAX_GUESTS, field: el.guests(),
      error: `Guests must be a whole number from 1 to ${grouped(MAX_GUESTS)}.` },
    { ok: budget >= MIN_BUDGET && budget <= MAX_BUDGET, field: el.budget(),
      error: `Budget must be between ${inr(MIN_BUDGET)} and ${inr(MAX_BUDGET)}.` },
  ];
  const failed = checks.find((c) => !c.ok);
  if (failed) return bad(failed.field, failed.error);
  const type = /** @type {HTMLSelectElement} */ (el.type()).value;
  return { brief: { event_type: type, event_date: date, budget_inr: budget, guests } };
}

/** @param {HTMLElement} field @param {string} error */
function bad(field, error) {
  field.setAttribute('aria-invalid', 'true');
  return { error, field };
}
