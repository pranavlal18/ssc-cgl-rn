import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLegacySetMap,
  buildChapterSetKeys,
  setKeyForMembers,
  legacySetKey,
  isValidSetKey,
  sortMemberIds,
  MAX_SET_KEY_LENGTH,
} from './practiceSets.ts';

const chapterKey = 'polity|ch_1';

function q(qid: string, passageGroup?: string | null) {
  return { qid, passageGroup: passageGroup ?? null };
}

test('set key is derived from chapter scope and sorted unique member ids', () => {
  const key = setKeyForMembers(chapterKey, ['bq_000003', 'bq_000001', 'bq_000002', 'bq_000001']);
  assert.equal(key, 'ceS2:polity|ch_1:bq_000001,bq_000002,bq_000003');
  assert.ok(isValidSetKey(key));
  assert.ok(!isValidSetKey('ceK_polity_ch_1_set0'));
  assert.equal(setKeyForMembers(chapterKey, ['bq_000002', 'bq_000001']), setKeyForMembers(chapterKey, ['bq_000001', 'bq_000002']));
  assert.notEqual(setKeyForMembers(chapterKey, ['bq_000001']), setKeyForMembers('history|ch_1', ['bq_000001']));
  assert.deepEqual(sortMemberIds(['bq_000010', 'bq_000002']), ['bq_000002', 'bq_000010']);
});

test('buildSets matches released chapter grouping rules and maps legacy keys', () => {
  const short = buildChapterSetKeys(chapterKey, [q('bq_000001'), q('bq_000002')]);
  assert.equal(short.length, 1);
  assert.equal(short[0].legacyKey, 'ceK_polity_ch_1_set0');
  assert.equal(short[0].key, 'ceS2:polity|ch_1:bq_000001,bq_000002');

  const qs = Array.from({ length: 25 }, (_, i) => q(`bq_${String(i + 1).padStart(6, '0')}`));
  const sets = buildChapterSetKeys(chapterKey, qs);
  assert.deepEqual(sets.map(s => s.indices.length), [10, 15]);
  assert.equal(sets[1].legacyKey, 'ceK_polity_ch_1_set1');
  const map = buildLegacySetMap([{ topicId: 'polity', chapterId: 'ch_1', questions: qs }]);
  assert.equal(map.get('ceK_polity_ch_1_set0'), sets[0].key);
  assert.equal(map.get('ceK_polity_ch_1_set1'), sets[1].key);
  assert.equal(map.size, 2);
});

test('passage-group chapters become one set per group when at least 80% carry a group', () => {
  const qs = Array.from({ length: 21 }, (_, i) => q(`bq_${String(i + 1).padStart(6, '0')}`, i < 10 ? 'P1' : i < 18 ? 'P2' : null));
  const sets = buildChapterSetKeys(chapterKey, qs);
  // 18/21 grouped (>=80%): P1 (10), P2 (8), solo items (3 separate single-question sets)
  assert.deepEqual(sets.map(s => s.indices.length), [10, 8, 1, 1, 1]);
  assert.equal(sets[0].legacyKey, legacySetKey('polity', 'ch_1', 0));
});

test('member changes produce different keys, so completion cannot transfer to different questions', () => {
  const before = buildChapterSetKeys(chapterKey, [q('bq_000001'), q('bq_000002')]);
  const reordered = buildChapterSetKeys(chapterKey, [q('bq_000002'), q('bq_000001')]);
  const inserted = buildChapterSetKeys(chapterKey, [q('bq_000001'), q('bq_000003')]);
  assert.equal(before[0].key, reordered[0].key);
  assert.notEqual(before[0].key, inserted[0].key);
});

test('set building rejects missing stable ids instead of falling back to positions', () => {
  assert.throws(() => buildChapterSetKeys(chapterKey, [{ qid: '', passageGroup: null }]));
  assert.throws(() => buildChapterSetKeys(chapterKey, [{ qid: 'bq_1', passageGroup: null }]));
});

test('set keys are bounded by the persisted-store length cap', () => {
  // A real practice set has at most 20 members (10-question sets, a <=20 last set, or passage groups).
  const members = Array.from({ length: 20 }, (_, i) => `bq_${String(i + 1).padStart(6, '0')}`);
  const key = setKeyForMembers(chapterKey, members);
  assert.ok(isValidSetKey(key));
  assert.ok(key.length <= MAX_SET_KEY_LENGTH);
  assert.equal(
    isValidSetKey('ceS2:polity|ch_1:' + 'bq_000001,'.repeat(41) + 'bq_000042'),
    false
  );
  assert.throws(() => setKeyForMembers('t'.repeat(300), members), /too long/);
});
