// @ts-check
/** Take the plan with you: plain-text summary (WhatsApp-ready), native share or copy, and a JSON file. */
import { day, inr, words } from './format.js';

/** @typedef {import('./state.js').State} State */

/**
 * A readable plain-text version of the plan.
 * @param {State} s
 * @returns {string}
 */
export function planText(s) {
  const { brief, plan } = s;
  const lines = [
    `PakkaPlan · ${brief.event_type.replace('_', ' ')} on ${day(brief.event_date)}`,
    `${brief.guests} guests · ${words(brief.budget_inr)} · ${s.passed.length}/12 checks passed`,
    '',
    'KEY DATES',
    ...[...plan.milestones].sort((a, b) => a.due_date.localeCompare(b.due_date)).map((m) => `• ${day(m.due_date)}: ${m.title}`),
    '',
    'ON THE DAY',
    ...plan.run_sheet.map((r) => `• ${r.start}–${r.end} ${r.title}`),
    '',
    'BUDGET',
    ...plan.budget.map((b) => `• ${b.category}: ${inr(b.amount_inr)}`),
    '',
    'TO DO',
    ...[...plan.checklist].sort((a, b) => a.due_date.localeCompare(b.due_date)).map((c) => `☐ ${c.text} (by ${day(c.due_date)})`),
  ];
  return lines.join('\n');
}

/**
 * Share with the system sheet where available, otherwise copy to the clipboard.
 * @param {State} s
 * @returns {Promise<'shared' | 'copied' | 'failed'>}
 */
export async function shareOrCopy(s) {
  const text = planText(s);
  try {
    if (navigator.share) {
      await navigator.share({ title: 'My PakkaPlan', text });
      return 'shared';
    }
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch (err) {
    return err instanceof DOMException && err.name === 'AbortError' ? 'shared' : 'failed';
  }
}

/** @param {State} s Download the plan as a JSON file. */
export function downloadJson(s) {
  const data = JSON.stringify({ brief: s.brief, plan: s.plan, passed: s.passed }, null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `pakkaplan-${s.brief.event_date}.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
