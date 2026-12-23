import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePoints,
  readStoredPoints,
  attemptRewardKey,
  evaluateRewardGate,
  sanitizeRewardedAttempts,
  MAX_REWARDED_ATTEMPTS,
  POINTS_MAX,
  POINTS_MIN,
} from './points.ts';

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

test('reward identity is order-independent, deduplicated and mode-specific', () => {
  const base = attemptRewardKey('retest', ['bq_000001', 'bq_000002']);
  assert.match(base ?? '', /^retest:[0-9a-f]{64}$/);
  assert.equal(
    base,
    attemptRewardKey('retest', ['bq_000002', 'bq_000001', 'bq_000001', null, undefined, ''])
  );
  assert.notEqual(base, attemptRewardKey('bookmarks', ['bq_000001', 'bq_000002']));
  assert.notEqual(base, attemptRewardKey('retest', ['bq_000001', 'bq_000003']));
  assert.equal(attemptRewardKey('practice', ['bq_000001']), null);
  assert.equal(attemptRewardKey('daily', ['bq_000001']), null);
  assert.equal(attemptRewardKey('retest', []), null);
  assert.equal(attemptRewardKey('retest', [null, undefined, '']), null);
});

test('gate pays once per exact content, ignoring order', () => {
  const qids = ['bq_000001', 'bq_000002'];
  const first = evaluateRewardGate('retest', qids, {});
  assert.equal(first.rewardMode, true);
  assert.equal(first.repeatBlocked, false);
  assert.equal(first.shouldRecord, true);

  const ledger = { [first.attemptKey!]: true as const };
  const repeat = evaluateRewardGate('retest', [...qids].reverse(), ledger);
  assert.equal(repeat.repeatBlocked, true);
  assert.equal(repeat.shouldRecord, false);

  assert.equal(evaluateRewardGate('bookmarks', qids, ledger).repeatBlocked, false);
  assert.equal(
    evaluateRewardGate('retest', ['bq_000001', 'bq_000003'], ledger).repeatBlocked,
    false
  );
  assert.equal(evaluateRewardGate('practice', qids, ledger).rewardMode, false);
});

test('gate fails closed for missing identity and a full ledger', () => {
  const invalid = evaluateRewardGate('retest', [null, ''], {});
  assert.equal(invalid.repeatBlocked, true);
  assert.equal(invalid.shouldRecord, false);

  const full: Record<string, true> = {};
  for (let i = 0; i < MAX_REWARDED_ATTEMPTS; i++) {
    full[`retest:${i.toString(16).padStart(64, '0')}`] = true;
  }
  const blocked = evaluateRewardGate('retest', ['bq_000001'], full);
  assert.equal(blocked.repeatBlocked, true);
  assert.equal(blocked.shouldRecord, false);
});

test('ledger sanitizer keeps every valid key (no silent eviction) and drops invalid ones', () => {
  const marathon = attemptRewardKey('marathon', ['bq_000001'])!;
  const smart = `smart:${'b'.repeat(64)}`;
  const out = sanitizeRewardedAttempts({
    [marathon]: true,
    [smart]: true,
    'retest:nothex': true,
    'practice:aaaa': true,
    [`bookmarks:${'a'.repeat(64)}`]: false,
  });
  assert.deepEqual(Object.keys(out).sort(), [marathon, smart].sort());

  const many: Record<string, true> = {};
  for (let i = 0; i < 2000; i++) many[`retest:${i.toString(16).padStart(64, '0')}`] = true;
  assert.equal(Object.keys(sanitizeRewardedAttempts(many)).length, 2000);
  assert.deepEqual(sanitizeRewardedAttempts(null), {});
  assert.deepEqual(sanitizeRewardedAttempts([marathon]), {});
});
