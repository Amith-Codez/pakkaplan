import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe, pairUp } from '../../public/js/diff.js';

test('lines with the same key become one change', () => {
  const rows = pairUp(['Venue · ₹3,30,000', 'Decor · ₹1,00,000'], ['Venue · ₹3,10,000', 'Decor · ₹1,00,000 ']);
  assert.deepEqual(rows[0], { kind: 'changed', key: 'Venue', from: '₹3,30,000', to: '₹3,10,000' });
  assert.equal(describe(rows[0]), 'Venue: ₹3,30,000 → ₹3,10,000');
});

test('unmatched lines stay removed or added', () => {
  const rows = pairUp(['19:00-20:00 · Dinner'], ['19:30-21:00 · Dinner and music']);
  assert.deepEqual(rows.map((r) => r.kind), ['removed', 'added']);
  assert.equal(describe(rows[1]), '19:30-21:00 · Dinner and music');
});

test('lines without a value are never paired', () => {
  assert.deepEqual(pairUp(['Book venue'], ['Book venue']).map((r) => r.kind), ['removed', 'added']);
});
