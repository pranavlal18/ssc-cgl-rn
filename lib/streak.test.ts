import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectiveStreak, isStreakActive, nextDailyStreak } from './streak.ts';

const D = '2026-12-21';

test('nextDailyStreak starts, extends and counts at most once per day', () => {
  assert.deepEqual(nextDailyStreak(0, null, D), { streak: 1, lastActiveDate: D, counted: true });
  assert.deepEqual(nextDailyStreak(1, '2026-12-20', D), {
    streak: 2,
    lastActiveDate: D,
    counted: true,
  });
  assert.deepEqual(nextDailyStreak(4, D, D), { streak: 4, lastActiveDate: D, counted: false });
  assert.deepEqual(nextDailyStreak(9, '2026-12-18', D), {
    streak: 1,
    lastActiveDate: D,
    counted: true,
  });
});

test('nextDailyStreak crosses month, year and leap-day boundaries', () => {
  assert.deepEqual(nextDailyStreak(3, '2026-12-31', '2027-01-01'), {
    streak: 4,
    lastActiveDate: '2027-01-01',
    counted: true,
  });
  assert.deepEqual(nextDailyStreak(3, '2024-02-28', '2024-02-29'), {
    streak: 4,
    lastActiveDate: '2024-02-29',
    counted: true,
  });
  assert.deepEqual(nextDailyStreak(3, '2024-02-29', '2024-03-01'), {
    streak: 4,
    lastActiveDate: '2024-03-01',
    counted: true,
  });
});

test('effectiveStreak shows the count only while the streak is alive', () => {
  assert.equal(effectiveStreak(5, D, D), 5);
  assert.equal(effectiveStreak(5, '2026-12-20', D), 5);
  assert.equal(effectiveStreak(5, '2026-12-19', D), 0);
  assert.equal(effectiveStreak(5, null, D), 0);
  assert.equal(effectiveStreak(0, D, D), 0);
  assert.equal(isStreakActive(2, '2026-12-20', D), true);
  assert.equal(isStreakActive(2, '2026-12-19', D), false);
});

test('streak helpers clamp malformed counts', () => {
  assert.equal(effectiveStreak(-3, D, D), 0);
  assert.equal(nextDailyStreak(-3, '2026-12-20', D).streak, 1);
  assert.equal(nextDailyStreak(Number.NaN, null, D).streak, 1);
  assert.equal(nextDailyStreak(2.9, '2026-12-20', D).streak, 3);
});
