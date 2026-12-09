// @ts-check
/** Proof: every mistake Devil's Advocate caught, exactly what changed, and who did the work. */
import { describe, pairUp } from '../diff.js';
import { h } from '../dom.js';
import { AGENT_NAMES, packageNames } from '../labels.js';
import { grouped } from '../format.js';
import { ruleLabel } from '../rules.js';
import { section } from './section.js';


/** @typedef {import('../state.js').State} State */

const SIGN = { changed: '~', removed: '−', added: '+' };
const SHOW = 5;

/** @param {import('../diff.js').Row} r */
const line = (r) => h('li', { class: r.kind === 'removed' ? 'del' : 'add' },
  h('b', { 'aria-hidden': 'true' }, SIGN[r.kind]), h('span', {}, h('span', { class: 'sr-only' }, `${r.kind}: `), describe(r)));

/** @param {string[]} removed @param {string[]} added */
function lines(removed, added) {
  const rows = pairUp(removed, added);
  const list = h('ul', { class: 'lines', 'aria-label': 'Before and after' }, rows.slice(0, SHOW).map(line));
  if (rows.length <= SHOW) return list;
  return h('div', {}, list, h('details', { class: 'more' }, h('summary', {}, `${rows.length - SHOW} more changes`),
    h('ul', { class: 'lines' }, rows.slice(SHOW).map(line))));
}

/** @typedef {import('../state.js').AuditRow} AuditRow */

/** @param {AuditRow[]} rows @returns {AuditRow[][]} rows grouped by round and package, in order */
function bySendBack(rows) {
  /** @type {Map<string, AuditRow[]>} */
  const groups = new Map();
  for (const r of rows) groups.set(`${r.round}|${r.package}`, [...(groups.get(`${r.round}|${r.package}`) ?? []), r]);
  return [...groups.values()];
}

/** @param {State} s @param {AuditRow[]} rows */
function caught(s, rows) {
  const first = rows[0];
  const byCode = first.outcome.includes('code');
  const fixedIn = byCode ? s.rounds : first.round + 1;
  const change = s.changes.find((c) => c.package === first.package && c.round === fixedIn && c.by === (byCode ? 'code' : 'workhorse'));
  const pkg = packageNames([first.package]);
  return h('li', { class: 'catch' },
    h('div', { class: 'catch-top' }, h('span', {}, `Round ${first.round} · ${pkg}`), h('span', {}, `${rows.length} ${rows.length === 1 ? 'problem' : 'problems'}`)),
    rows.map((r) => h('div', { class: 'issue' }, h('strong', {}, r.source === 'ai' ? 'AI review: real-world risk' : ruleLabel(r.rule_id)), h('p', {}, r.message))),
    change ? lines(change.removed, change.added) : null,
    h('span', { class: 'outcome' }, `✓ ${first.outcome}`));
}

/** @param {State} s */
function engine(s) {
  return h('ul', { class: 'engine' }, Object.entries(AGENT_NAMES).map(([id, name]) => {
    const a = s.agents[id];
    const spend = a ? `${a.calls ? `${a.calls} AI call${a.calls === 1 ? '' : 's'} · ${grouped(a.tokens)} tokens` : 'No AI call'} · ${a.seconds.toFixed(1)} s` : 'Replayed from cache';
    return h('li', {}, h('b', {}, name), `${a?.provider ?? 'Cached'} · ${spend}`);
  }));
}

/** @param {State} s */
export function proofSection(s) {
  const list = s.audit.length
    ? h('ol', { class: 'caught' }, bySendBack(s.audit).map((rows) => caught(s, rows)))
    : h('p', { class: 'empty' }, 'Nothing needed sending back: all 12 checks and the AI review passed in round 1.');
  const note = s.fallbacks.length
    ? h('p', { class: 'muted' }, `The built-in planner stood in for: ${s.fallbacks.join(', ')}. Every rule still applied.`)
    : null;
  return section('proof', 'What Devil’s Advocate caught', 'Every mistake found, which round caught it, and the exact lines that changed.', [list, engine(s), note]);
}
