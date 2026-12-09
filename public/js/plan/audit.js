// @ts-check
/** Audit tab: every mistake Devil's Advocate raised, which package it went back to, and how it was fixed. */
import { h } from '../dom.js';
import { ruleLabel } from '../rules.js';

/** @param {import('../state.js').AuditRow[]} rows @param {string[]} fallbacks */
export function auditPanel(rows, fallbacks) {
  const list = rows.length
    ? h('ol', { class: 'audit' }, rows.map((r) => h('li', {},
      h('span', { class: 'tag' }, `Round ${r.round} · ${r.rule_id} · sent to ${r.package}${r.source === 'ai' ? ' · AI review' : ''}`),
      h('strong', {}, ruleLabel(r.rule_id)),
      h('span', {}, r.message),
      h('span', { class: 'fix' }, r.outcome))))
    : h('p', { class: 'empty' }, 'Devil’s Advocate found nothing to send back: every check passed in round 1.');
  const note = fallbacks.length
    ? h('p', { class: 'muted' }, `The AI was unavailable for: ${fallbacks.join(', ')}. The built-in planner filled in, and every rule still applied.`)
    : null;
  return h('div', {}, list, note);
}
