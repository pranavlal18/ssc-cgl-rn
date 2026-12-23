import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSectionTimerState,
  elapsedMs,
  firstUnlockedSection,
  isSectionLocked,
  lockedFlags,
  remainingMs,
  sanitizeSpentMs,
  snapshotSpentMs,
} from './sectionTimers.ts';

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const LIMIT = 15 * MIN;

test('a fresh section timer starts at zero and is not locked', () => {
  const state = createSectionTimerState(4);
  assert.deepEqual(state.baseSpentMs, [0, 0, 0, 0]);
  assert.deepEqual(state.startedAt, [null, null, null, null]);
  assert.equal(elapsedMs(state, 0, T0), 0);
  assert.equal(isSectionLocked(state, 0, T0, LIMIT), false);
});

test('elapsed and remaining time follow the started clock', () => {
  const state = createSectionTimerState(4);
  state.startedAt[0] = T0;
  assert.equal(elapsedMs(state, 0, T0 + 5 * MIN), 5 * MIN);
  assert.equal(remainingMs(state, 0, T0 + 5 * MIN, LIMIT), 10 * MIN);
  assert.equal(remainingMs(state, 0, T0 + 20 * MIN, LIMIT), 0);
  assert.equal(remainingMs(state, 0, T0, 0), Number.POSITIVE_INFINITY);
});

test('a section locks exactly at its limit and stays locked', () => {
  const state = createSectionTimerState(4);
  state.startedAt[1] = T0;
  assert.equal(isSectionLocked(state, 1, T0 + LIMIT - 1, LIMIT), false);
  assert.equal(isSectionLocked(state, 1, T0 + LIMIT, LIMIT), true);
  assert.deepEqual(lockedFlags(state, T0 + LIMIT, LIMIT), [false, true, false, false]);
});

test('saved elapsed time resumes from the draft', () => {
  const state = createSectionTimerState(4, [10 * MIN, 0, 2 * MIN, 0]);
  assert.deepEqual(state.baseSpentMs, [10 * MIN, 0, 2 * MIN, 0]);
  state.startedAt[0] = T0;
  assert.equal(elapsedMs(state, 0, T0 + MIN), 11 * MIN);
  assert.equal(isSectionLocked(state, 0, T0 + 5 * MIN, LIMIT), true);
  assert.equal(isSectionLocked(state, 1, T0 + 5 * MIN, LIMIT), false);
});

test('snapshot persists base plus live time for every section', () => {
  const state = createSectionTimerState(2, [MIN, 0]);
  state.startedAt[0] = T0;
  assert.deepEqual(snapshotSpentMs(state, T0 + 2 * MIN), [3 * MIN, 0]);
});

test('next unlocked section searches forward and wraps', () => {
  assert.equal(firstUnlockedSection([false, false, false]), 0);
  assert.equal(firstUnlockedSection([true, false, true], 0), 1);
  assert.equal(firstUnlockedSection([false, true, true], 1), 0);
  assert.equal(firstUnlockedSection([true, true, true], 0), null);
  assert.equal(firstUnlockedSection([]), null);
});

test('saved elapsed values are validated strictly', () => {
  assert.deepEqual(sanitizeSpentMs([1, 2, 3], 3), [1, 2, 3]);
  assert.equal(sanitizeSpentMs([1, 2], 3), null);
  assert.equal(sanitizeSpentMs([1, -2, 3], 3), null);
  assert.equal(sanitizeSpentMs([1, Number.NaN, 3], 3), null);
  assert.equal(sanitizeSpentMs('nope', 3), null);
  assert.deepEqual(sanitizeSpentMs([1, 2], 0), null);
});
