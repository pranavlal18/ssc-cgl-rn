import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatProgressPercent, progressLabel, progressPercent } from './homeMetrics.ts';

test('progress percent is safe for empty and malformed totals', () => {
  assert.equal(progressPercent(2, 487), 0.4);
  assert.equal(progressPercent(0, 0), 0);
  assert.equal(progressPercent(5, 0), 0);
  assert.equal(progressPercent(-5, 10), 0);
  assert.equal(progressPercent(Number.NaN, 10), 0);
  assert.equal(progressPercent(20, 10), 100);
});

test('progress percent formatting keeps small values readable', () => {
  assert.equal(formatProgressPercent(2, 487), '0.4%');
  assert.equal(formatProgressPercent(12, 100), '12%');
  assert.equal(formatProgressPercent(0, 100), '0%');
  assert.equal(formatProgressPercent(0, 0), '0%');
});

test('progress labels handle a missing catalogue', () => {
  assert.equal(progressLabel(0, 0), 'Chapters load with the study content');
  assert.equal(progressLabel(2, 487), '2 of 487 chapters studied (0.4%)');
});
