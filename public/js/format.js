// @ts-check
/** Indian money and date formatting. */

const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const NUM = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const DAY = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const LAKH = 100000;
const CRORE = 10000000;

/** @param {number} n @returns {string} e.g. ₹12,00,000 */
export const inr = (n) => INR.format(n);

/** @param {number} n @returns {string} e.g. 12,00,000 */
export const grouped = (n) => NUM.format(n);

/**
 * Short spoken form of a rupee amount.
 * @param {number} n
 * @returns {string} e.g. "₹12 lakh", "₹1.5 crore", "₹45,000"
 */
export function words(n) {
  if (n >= CRORE) return `₹${trim(n / CRORE)} crore`;
  if (n >= LAKH) return `₹${trim(n / LAKH)} lakh`;
  return inr(n);
}

/** @param {number} x */
const trim = (x) => String(Math.round(x * 100) / 100);

/**
 * Parse whatever the user typed into whole rupees.
 * @param {string} text
 * @returns {number | null}
 */
export function parseRupees(text) {
  const digits = text.replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

/** @param {string} iso YYYY-MM-DD @returns {Date} */
const utc = (iso) => new Date(`${iso}T00:00:00Z`);

/** @param {string} iso @returns {string} e.g. 23 Feb 2027 */
export const day = (iso) => DAY.format(utc(iso));

/** @param {string} iso @returns {string} e.g. 23 Feb */
export const shortDay = (iso) => SHORT.format(utc(iso));

/**
 * Whole days from one ISO date to another.
 * @param {string} from
 * @param {string} to
 */
export const daysBetween = (from, to) => Math.round((utc(to).getTime() - utc(from).getTime()) / 86400000);

/**
 * Today's date in India as YYYY-MM-DD.
 * @returns {string}
 */
export function todayIST() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  return parts;
}

/**
 * Add days to an ISO date.
 * @param {string} iso
 * @param {number} days
 */
export function addDays(iso, days) {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** @param {number} n @param {string} one @param {string} [many] */
export const plural = (n, one, many = `${one}s`) => `${grouped(n)} ${n === 1 ? one : many}`;
