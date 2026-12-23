import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePoints, readStoredPoints, POINTS_MAX, POINTS_MIN } from './points.ts';

test('new points are preferred over the legacy coins field', () => {
  assert.equal(readStoredPoints({ points: 120, coins: 5 }), 120);
  assert.equal(readStoredPoints({ points: 0, coins: 5 }), 0);
});

test('a 1.1.0 balance stored as coins is preserved', () => {
  assert.equal(readStoredPoints({ coins: 321 }), 321);
  assert.equal(readStoredPoints({ coins: -12 }), -12);
  assert.equal(readStoredPoints({ state: { coins: 1 } }), 0, 'only the top level is read');
});

test('missing and malformed balances become zero', () => {
  assert.equal(readStoredPoints({}), 0);
  assert.equal(readStoredPoints(null), 0);
  assert.equal(readStoredPoints([]), 0);
  assert.equal(readStoredPoints({ points: '10' }), 0);
  assert.equal(readStoredPoints({ points: '10', coins: 5 }), 5, 'malformed points fall back');
  assert.equal(readStoredPoints({ points: Number.NaN }), 0);
  assert.equal(readStoredPoints({ coins: Infinity }), 0);
});

test('balances are floored and clamped', () => {
  assert.equal(normalizePoints(12.9), 12);
  assert.equal(normalizePoints(-12.9), -13);
  assert.equal(normalizePoints(POINTS_MAX + 1), POINTS_MAX);
  assert.equal(normalizePoints(POINTS_MIN - 1), POINTS_MIN);
});
