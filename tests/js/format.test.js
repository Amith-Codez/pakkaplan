import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, daysBetween, grouped, inr, parseRupees, plural, words } from '../../public/js/format.js';

test('rupees use Indian digit grouping', () => {
  assert.equal(grouped(1234567), '12,34,567');
  assert.equal(inr(800000), '₹8,00,000');
});

test('large amounts read as lakh and crore', () => {
  assert.equal(words(1200000), '₹12 lakh');
  assert.equal(words(15000000), '₹1.5 crore');
  assert.equal(words(45000), '₹45,000');
});

test('typed money is parsed safely', () => {
  assert.equal(parseRupees('₹ 8,00,000'), 800000);
  assert.equal(parseRupees('abc'), null);
  assert.equal(parseRupees('9'.repeat(30)), null);
});

test('date maths is time-zone safe', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-12-09', '2027-02-22'), 75);
});

test('plural words', () => {
  assert.equal(plural(1, 'round'), '1 round');
  assert.equal(plural(3, 'round'), '3 rounds');
});
