import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GK_SETTINGS,
  GK_MAX_BOX,
  countGkDue,
  dueGkQids,
  formatReminderTime,
  gradeGkCard,
  isGkCardDue,
  isGkCardId,
  isGkSubjectVisible,
  isValidReminderTime,
  newGkRemaining,
  nextReminderAt,
  sanitizeGkCards,
  sanitizeGkCursor,
  sanitizeGkNewSeen,
  sanitizeGkSettings,
  takeNewCards,
} from './gkRecall.ts';

const NOW = Date.UTC(2026, 11, 23, 12, 0, 0);
const DAY = 86_400_000;

test('card ids and reminder times are validated strictly', () => {
  assert.ok(isGkCardId('ol_000001'));
  assert.ok(!isGkCardId('polity|ch_1|0'));
  assert.ok(!isGkCardId('ol_1'));
  assert.ok(isValidReminderTime('20:00'));
  assert.ok(isValidReminderTime('00:05'));
  assert.ok(!isValidReminderTime('24:00'));
  assert.ok(!isValidReminderTime('8:00'));
  assert.ok(!isValidReminderTime('20:60'));
});

test('English grammar one-liners follow the Railway-only hiding rule', () => {
  assert.equal(isGkSubjectVisible('english_grammar', 'rrb_ntpc_sm'), false);
  assert.equal(isGkSubjectVisible('english_grammar', 'ssc_cgl'), true);
  assert.equal(isGkSubjectVisible('english_grammar', 'both'), true);
  assert.equal(isGkSubjectVisible('history', 'rrb_ntpc_sm'), true);
  assert.equal(isGkSubjectVisible('english_grammar', undefined), true);
});

test('again returns after the delay; good and easy grow the box', () => {
  const again = gradeGkCard(undefined, 'again', NOW, 10);
  assert.equal(again.box, 0);
  assert.equal(again.dueAt, NOW + 10 * 60_000);
  assert.equal(again.lapses, 1);

  const good = gradeGkCard(undefined, 'good', NOW);
  assert.equal(good.box, 1);
  assert.equal(good.dueAt, NOW + DAY);

  const easy = gradeGkCard(undefined, 'easy', NOW);
  assert.equal(easy.box, 2);
  assert.equal(easy.dueAt, NOW + 3 * DAY);

  const hard = gradeGkCard(undefined, 'hard', NOW);
  assert.equal(hard.box, 1);
  assert.equal(hard.dueAt, NOW + Math.round(0.5 * DAY));
});

test('boxes cap and hard keeps the current box with half the interval', () => {
  const maxed = { box: GK_MAX_BOX, dueAt: NOW, reps: 9, lapses: 0, lastSeenAt: NOW };
  const good = gradeGkCard(maxed, 'good', NOW);
  assert.equal(good.box, GK_MAX_BOX);
  const hard = gradeGkCard(maxed, 'hard', NOW);
  assert.equal(hard.box, GK_MAX_BOX);
  assert.equal(hard.dueAt, NOW + 30 * DAY);
  const again = gradeGkCard(maxed, 'again', NOW, 5);
  assert.equal(again.box, 0);
  assert.equal(again.dueAt, NOW + 5 * 60_000);
});

test('due cards are ordered most overdue first and only past cards count', () => {
  const cards = {
    ol_000003: { box: 1, dueAt: NOW - 1000, reps: 1, lapses: 0, lastSeenAt: 0 },
    ol_000001: { box: 1, dueAt: NOW - 5000, reps: 1, lapses: 0, lastSeenAt: 0 },
    ol_000002: { box: 1, dueAt: NOW + 1000, reps: 1, lapses: 0, lastSeenAt: 0 },
  };
  assert.deepEqual(dueGkQids(cards, NOW), ['ol_000001', 'ol_000003']);
  assert.equal(countGkDue(cards, NOW), 2);
  assert.equal(isGkCardDue(cards.ol_000002, NOW), false);
  assert.equal(isGkCardDue(undefined, NOW), false);
});

test('daily new budget shrinks with cards introduced today and never goes negative', () => {
  const settings = DEFAULT_GK_SETTINGS;
  assert.equal(newGkRemaining(settings, 0), 10);
  assert.equal(newGkRemaining(settings, 4), 6);
  assert.equal(newGkRemaining(settings, 10), 0);
  assert.equal(newGkRemaining(settings, 99), 0);
  assert.equal(newGkRemaining(settings, Number.NaN), 10);
});

test('next reminder is today when the time is ahead, otherwise tomorrow', () => {
  const morning = new Date(2026, 11, 23, 8, 30).getTime();
  const today = nextReminderAt('20:00', morning);
  assert.equal(new Date(today!).getDate(), 23);
  assert.equal(new Date(today!).getHours(), 20);

  const evening = new Date(2026, 11, 23, 21, 30).getTime();
  const tomorrow = nextReminderAt('20:00', evening);
  assert.equal(new Date(tomorrow!).getDate(), 24);
  assert.equal(new Date(tomorrow!).getHours(), 20);

  assert.equal(nextReminderAt('bad', morning), null);
  assert.equal(formatReminderTime('20:05'), '8:05 PM');
  assert.equal(formatReminderTime('00:00'), '12:00 AM');
  assert.equal(formatReminderTime('12:00'), '12:00 PM');
});

test('sanitizers drop malformed SRS state and clamp settings', () => {
  const cards = sanitizeGkCards({
    ol_000001: { box: 99, dueAt: NOW, reps: -1, lapses: 3, lastSeenAt: NOW },
    ol_000002: { box: 1, dueAt: 0 },
    'polity|ch_1|0': { box: 1, dueAt: NOW },
    ol_000003: 'nope',
  });
  assert.deepEqual(Object.keys(cards), ['ol_000001']);
  assert.equal(cards.ol_000001.box, GK_MAX_BOX);
  assert.equal(cards.ol_000001.reps, 0);

  const seen = sanitizeGkNewSeen({ '2026-12-23': 7, '2026-12-22': 999, bad: 4 });
  assert.deepEqual(seen, { '2026-12-22': 100, '2026-12-23': 7 });

  const settings = sanitizeGkSettings({
    dailyNewLimit: 999,
    sessionBatchSize: -3,
    againDelayMinutes: 0,
    reminderEnabled: 'yes',
    reminderTime: '25:00',
  });
  assert.equal(settings.dailyNewLimit, 50);
  assert.equal(settings.sessionBatchSize, 5);
  assert.equal(settings.againDelayMinutes, 1);
  assert.equal(settings.reminderEnabled, false);
  assert.equal(settings.reminderTime, '20:00');

  assert.equal(sanitizeGkCursor('ol_000042'), 'ol_000042');
  assert.equal(sanitizeGkCursor('nope'), null);
  assert.equal(sanitizeGkCursor(7), null);
});

test('new-card scan never commits the cursor past an ungraded card', () => {
  const all = Array.from({ length: 30 }, (_, i) => ({ qid: `ol_${String(i + 1).padStart(6, '0')}` }));
  const known = new Set(['ol_000001', 'ol_000002', 'ol_000003']);
  const fetchAfter = (cursor: string | null, limit: number) =>
    all.filter(c => !cursor || c.qid > cursor).slice(0, limit);

  const first = takeNewCards({
    cursor: null,
    limit: 5,
    isKnown: qid => known.has(qid),
    fetchAfter,
  });
  assert.deepEqual(first.picked.map(c => c.qid), ['ol_000004', 'ol_000005', 'ol_000006', 'ol_000007', 'ol_000008']);
  // Cursor stops after the known prefix, not after the picked cards.
  assert.equal(first.committedCursor, 'ol_000003');

  // Known cards after a picked card must not move the cursor either.
  const gapKnown = new Set(['ol_000001', 'ol_000003']);
  const second = takeNewCards({
    cursor: null,
    limit: 2,
    isKnown: qid => gapKnown.has(qid),
    fetchAfter,
  });
  assert.deepEqual(second.picked.map(c => c.qid), ['ol_000002', 'ol_000004']);
  assert.equal(second.committedCursor, 'ol_000001');

  // Once the picked cards are graded, the cursor advances past them.
  const third = takeNewCards({
    cursor: first.committedCursor,
    limit: 3,
    isKnown: qid => known.has(qid) || qid <= 'ol_000005',
    fetchAfter,
  });
  assert.deepEqual(third.picked.map(c => c.qid), ['ol_000006', 'ol_000007', 'ol_000008']);
  assert.equal(third.committedCursor, 'ol_000005');

  const none = takeNewCards({ cursor: null, limit: 0, isKnown: () => false, fetchAfter });
  assert.deepEqual(none, { picked: [], committedCursor: null });
});
