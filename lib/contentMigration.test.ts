import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isLegacyBankQid,
  isStableBankQid,
  isStableOnelinerId,
  isNewSetKey,
  migratePersistedState,
  migrateMockDraft,
  mergeMistakeEntries,
  validateStrictState,
  makeResolver,
  type ProgressResolver,
} from './contentIds.ts';

const resolver: ProgressResolver = makeResolver({
  bankAliases: {
    'polity|ch_1|0': 'bq_000001',
    'polity|ch_1|1': 'bq_000002',
    'history|ch_1|5': 'bq_000010',
  },
  onelinerAliases: {
    'ol:polity|ch_1|0': 'ol_000001',
  },
  setKeys: {
    ceK_polity_ch_1_set0: 'ceS2:polity|ch_1:bq_000001,bq_000002',
  },
});

test('qid formats are validated without parsing stable ids positionally', () => {
  assert.ok(isStableBankQid('bq_000001'));
  assert.ok(isStableOnelinerId('ol_000001'));
  assert.ok(!isStableBankQid('polity|ch_1|0'));
  assert.ok(!isStableBankQid('bq_1'));
  assert.ok(isLegacyBankQid('polity|ch_1|0'));
  assert.ok(!isLegacyBankQid('polity|ch_1|x'));
  assert.ok(!isNewSetKey('ceK_polity_ch_1_set0'));
  assert.ok(isNewSetKey('ceS2:polity|ch_1:bq_000001,bq_000002'));
});

test('resolver maps legacy and stable ids and reports unknown ids', () => {
  assert.equal(resolver.resolveBankQid('polity|ch_1|0'), 'bq_000001');
  assert.equal(resolver.resolveBankQid('bq_000001'), 'bq_000001');
  assert.equal(resolver.resolveBankQid('polity|ch_1|9'), null);
  assert.equal(resolver.resolveBankQid('bq_000099'), 'bq_000099');
  assert.equal(resolver.resolveBankQid('not-a-qid'), null);
  assert.equal(resolver.resolveOnelinerId('ol:polity|ch_1|0'), 'ol_000001');
  assert.equal(resolver.resolveOnelinerId('ol_000001'), 'ol_000001');
  assert.equal(resolver.resolveSetKey('ceK_polity_ch_1_set0'), 'ceS2:polity|ch_1:bq_000001,bq_000002');
  assert.equal(resolver.resolveSetKey('ceS2:polity|ch_1:bq_000001,bq_000002'), 'ceS2:polity|ch_1:bq_000001,bq_000002');
  assert.equal(resolver.resolveSetKey('ceK_polity_ch_1_set9'), null);
});

test('migrates bookmarks, mistakes, completed sets and keeps unmatched legacy sets dormant', () => {
  const raw = {
    darkMode: true,
    bookmarks: ['polity|ch_1|1', 'polity|ch_1|0', 'polity|ch_1|1'],
    mistakes: {
      'polity|ch_1|0': { count: 2, lastWrong: 100, intervalDays: 1, nextReviewAt: 200, reps: 0 },
      'history|ch_1|5': { count: 1, lastWrong: 50, reps: 1 },
    },
    completedSets: {
      ceK_polity_ch_1_set0: true,
      ceK_polity_ch_1_set9: true,
    },
  };
  const res = migratePersistedState(raw, resolver);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.deepEqual(res.value.bookmarks, ['bq_000002', 'bq_000001']);
  assert.deepEqual(Object.keys(res.value.mistakes).sort(), ['bq_000001', 'bq_000010']);
  assert.deepEqual(res.value.completedSets, { 'ceS2:polity|ch_1:bq_000001,bq_000002': true });
  assert.deepEqual(res.value.dormantCompletedSets, { ceK_polity_ch_1_set9: true });
  assert.equal(res.value.darkMode, true);
  assert.equal(validateStrictState(res.value).ok, true);
  // Idempotent: migrating the migrated output changes nothing.
  const again = migratePersistedState(res.value, resolver);
  assert.equal(again.ok, true);
  if (again.ok) {
    assert.deepEqual(again.value, res.value);
  }
});

test('fails closed on any unmapped legacy qid and writes nothing', () => {
  const res = migratePersistedState({ bookmarks: ['polity|ch_1|0', 'polity|ch_1|9'] }, resolver);
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.errors.length, 1);
    assert.match(res.errors[0], /polity\|ch_1\|9/);
  }
  const badMistake = migratePersistedState({ mistakes: { 'polity|ch_1|9': { count: 1, lastWrong: 1 } } }, resolver);
  assert.equal(badMistake.ok, false);
});

test('mistake merge is deterministic for colliding aliases', () => {
  const merged = mergeMistakeEntries(
    { count: 2, lastWrong: 100, intervalDays: 3, nextReviewAt: 500, reps: 1 },
    { count: 4, lastWrong: 300, intervalDays: 1, nextReviewAt: 200, reps: 3 }
  );
  assert.equal(merged.count, 6);
  assert.equal(merged.lastWrong, 300);
  assert.equal(merged.intervalDays, 3);
  assert.equal(merged.reps, 3);
  assert.equal(merged.nextReviewAt, 500);
});

test('mock draft embedded qids are migrated and unknown ones block the draft', () => {
  const draft = {
    mockId: 'mock-1',
    title: 'Mock',
    sections: [
      {
        id: 'ga',
        name: 'GA',
        questions: [
          { q: 'a', options: ['1', '2', '3', '4'], answer: 0, explain: '', qid: 'polity|ch_1|0' },
          { q: 'b', options: ['1', '2', '3', '4'], answer: 0, explain: '' },
        ],
      },
    ],
    answers: [1, null],
    marked: [false, false],
    idx: 0,
    startedAt: 1,
    durationSec: 60,
    correctMark: 2,
    wrongMark: -0.5,
    savedAt: 2,
  };
  const ok = migrateMockDraft(draft, resolver);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.sections[0].questions[0].qid, 'bq_000001');
    assert.equal('qid' in ok.value.sections[0].questions[1], false);
    assert.equal(draft.sections[0].questions[0].qid, 'polity|ch_1|0');
  }
  const bad = migrateMockDraft(
    { ...draft, sections: [{ id: 'ga', name: 'GA', questions: [{ q: 'x', qid: 'polity|ch_1|9' }] }] },
    resolver
  );
  assert.equal(bad.ok, false);
});

test('strict validation rejects legacy ids and legacy set keys', () => {
  const bad = validateStrictState({
    bookmarks: ['polity|ch_1|0'],
    mistakes: { 'polity|ch_1|0': { count: 1, lastWrong: 1 } },
    completedSets: { ceK_polity_ch_1_set0: true },
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 3);
});

test('app-only state (GK session, notification history) passes migration untouched', () => {
  const gkSession = {
    cards: [
      {
        qid: 'ol_000001',
        q: 'Question',
        a: 'Answer',
        subjectId: 'history',
        chapterId: 'ch_1',
        chapterTitle: 'History',
      },
    ],
    index: 0,
    revealed: true,
    grades: { again: 0, hard: 0, good: 1, easy: 0 },
    dueCount: 1,
    newCount: 1,
    startedAt: 10,
    updatedAt: 20,
  };
  const notificationHistory = [
    { id: 'ntf_1', at: 20, kind: 'scheduled', title: 'Daily reminder scheduled', route: '/study/reminders' },
  ];
  const rewardedAttempts = { [`retest:${'a'.repeat(64)}`]: true };
  const result = migratePersistedState(
    { bookmarks: ['polity|ch_1|0'], gkSession, notificationHistory, rewardedAttempts },
    resolver
  );
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.value.gkSession, gkSession);
    assert.deepEqual(result.value.notificationHistory, notificationHistory);
    assert.deepEqual(result.value.rewardedAttempts, rewardedAttempts);
    assert.deepEqual(result.value.bookmarks, ['bq_000001']);
  }
});
