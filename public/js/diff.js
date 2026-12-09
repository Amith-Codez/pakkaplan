// @ts-check
/** Pair "removed" and "added" lines that share a key ("Venue · ₹3,00,000") into one "changed" row. */

/** @typedef {{kind: 'changed', key: string, from: string, to: string} | {kind: 'removed' | 'added', text: string}} Row */

/** @param {string} line @returns {[string, string]} key and value, split at the last " · " */
function split(line) {
  const at = line.lastIndexOf(' · ');
  return at < 0 ? [line, ''] : [line.slice(0, at), line.slice(at + 3)];
}

/**
 * @param {string[]} removed @param {string[]} added
 * @returns {Row[]}
 */
export function pairUp(removed, added) {
  const fresh = new Map(added.map((line) => [split(line)[0], line]));
  /** @type {Row[]} */
  const rows = [];
  for (const line of removed) {
    const [key, from] = split(line);
    const match = fresh.get(key);
    if (match !== undefined && from) {
      rows.push({ kind: 'changed', key, from, to: split(match)[1] });
      fresh.delete(key);
    } else {
      rows.push({ kind: 'removed', text: line });
    }
  }
  for (const line of fresh.values()) rows.push({ kind: 'added', text: line });
  return rows;
}

/** @param {Row} r @returns {string} one readable line */
export const describe = (r) => (r.kind === 'changed' ? `${r.key}: ${r.from} → ${r.to}` : r.text);
