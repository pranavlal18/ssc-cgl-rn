import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sha256Hex } from './sha256.ts';
import {
  MIGRATION_VERSION,
  STORE_KEY,
  MOCK_DRAFT_KEY,
  JOURNAL_KEY,
  MARKER_KEY,
  runProgressMigration,
  buildRecoveryBundle,
  isMigrationComplete,
  type SyncKeyValueStorage,
} from '../store/progressMigration.ts';
import { makeResolver, type ProgressResolver } from './contentIds.ts';

function memoryStorage(initial: Record<string, string> = {}): SyncKeyValueStorage & { data: Record<string, string> } {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getString: (k) => (k in data ? data[k] : null),
    set: (k, v) => {
      data[k] = v;
    },
    remove: (k) => {
      delete data[k];
    },
  };
}

const resolver: ProgressResolver = makeResolver({
  bankAliases: {
    'polity|ch_1|0': 'bq_000001',
    'polity|ch_1|1': 'bq_000002',
  },
  setKeys: {
    ceK_polity_ch_1_set0: 'ceS2:polity|ch_1:bq_000001,bq_000002',
  },
});

function legacyStore() {
  return JSON.stringify({
    state: {
      darkMode: true,
      bookmarks: ['polity|ch_1|0'],
      mistakes: {
        'polity|ch_1|1': { count: 2, lastWrong: 100, intervalDays: 1, nextReviewAt: 200, reps: 0 },
      },
      completedSets: { ceK_polity_ch_1_set0: true, ceK_polity_ch_1_set9: true },
      coins: 42,
    },
    version: 0,
  });
}

function legacyDraft() {
  return JSON.stringify({
    mockId: 'mock-1',
    title: 'Mock',
    sections: [{ id: 'ga', name: 'GA', questions: [{ q: 'x', qid: 'polity|ch_1|0' }] }],
    answers: [null],
    marked: [false],
    idx: 0,
    startedAt: 1,
    durationSec: 60,
    correctMark: 2,
    wrongMark: -0.5,
    savedAt: 2,
  });
}

test('sha256 matches known vectors', () => {
  assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256Hex('नमस्ते'), 'ddb08d77c2d511947652161b35987022711aa216387b041dd459a03eb66a8304');
});

test('empty storage marks migration complete instead of re-running forever', () => {
  const storage = memoryStorage();
  const first = runProgressMigration({
    storage,
    loadResolver: () => resolver,
    now: () => 1_700_000_000_000,
    contentRelease: '2026.12.1',
  });
  assert.equal(first.status, 'nothing_to_migrate');
  const marker = JSON.parse(storage.data[MARKER_KEY]);
  assert.equal(marker.version, MIGRATION_VERSION);
  const second = runProgressMigration({
    storage,
    loadResolver: () => resolver,
    now: () => 1_700_000_001_000,
    contentRelease: '2026.12.1',
  });
  assert.equal(second.status, 'already_migrated');
});

test('migrates store and mock draft atomically and marks completion last', () => {
  const storage = memoryStorage({ [STORE_KEY]: legacyStore(), [MOCK_DRAFT_KEY]: legacyDraft() });
  const writes: string[] = [];
  const journalWrites: string[] = [];
  const origSet = storage.set;
  storage.set = (k, v) => {
    writes.push(k);
    if (k === JOURNAL_KEY) journalWrites.push(v);
    origSet(k, v);
  };
  const res = runProgressMigration({
    storage,
    loadResolver: () => resolver,
    now: () => 1_700_000_000_000,
    contentRelease: '2026.12.1',
  });
  assert.equal(res.status, 'migrated');
  const state = JSON.parse(storage.data[STORE_KEY]).state;
  assert.deepEqual(state.bookmarks, ['bq_000001']);
  assert.deepEqual(Object.keys(state.mistakes), ['bq_000002']);
  assert.deepEqual(state.completedSets, { 'ceS2:polity|ch_1:bq_000001,bq_000002': true });
  assert.deepEqual(state.dormantCompletedSets, { ceK_polity_ch_1_set9: true });
  assert.equal(state.coins, 42);
  const draft = JSON.parse(storage.data[MOCK_DRAFT_KEY]);
  assert.equal(draft.sections[0].questions[0].qid, 'bq_000001');
  const marker = JSON.parse(storage.data[MARKER_KEY]);
  assert.equal(marker.version, MIGRATION_VERSION);
  assert.equal(marker.contentRelease, '2026.12.1');
  // Journal snapshot retains the raw legacy inputs for rollback/recovery.
  const prepared = JSON.parse(journalWrites[0]);
  assert.equal(prepared.status, 'prepared');
  assert.equal(prepared.snapshot.appStore, legacyStore());
  assert.equal(prepared.snapshot.mockDraft, legacyDraft());
  assert.equal(prepared.snapshot.appStoreSha256, sha256Hex(legacyStore()));
  const committed = JSON.parse(journalWrites[journalWrites.length - 1]);
  assert.equal(committed.status, 'committed');
  // A clean run removes the journal so the marker is trusted on the next launch.
  assert.equal(storage.data[JOURNAL_KEY], undefined);
  // Ordering: journal prepared before migrated store write, marker after values.
  assert.ok(writes.indexOf(JOURNAL_KEY) < writes.indexOf(STORE_KEY));
  assert.equal(writes[writes.length - 1], MARKER_KEY);
  // Idempotent second run does nothing.
  const before = { ...storage.data };
  const again = runProgressMigration({ storage, loadResolver: () => resolver, now: () => 2, contentRelease: '2026.12.1' });
  assert.equal(again.status, 'already_migrated');
  assert.deepEqual(storage.data, before);
});

test('a marker with a leftover prepared journal is re-verified from the snapshot', () => {
  const storage = memoryStorage({ [STORE_KEY]: legacyStore(), [MOCK_DRAFT_KEY]: legacyDraft() });
  const first = runProgressMigration({
    storage,
    loadResolver: () => resolver,
    now: () => 1_700_000_000_000,
    contentRelease: '2026.12.1',
  });
  assert.equal(first.status, 'migrated');
  assert.equal(storage.data[JOURNAL_KEY], undefined);

  // Simulate a power loss where the marker survived but the migrated store
  // write did not: the marker alone must not be trusted.
  storage.data[STORE_KEY] = legacyStore();
  storage.data[JOURNAL_KEY] = JSON.stringify({
    schema: 1,
    migrationVersion: MIGRATION_VERSION,
    contentRelease: '2026.12.1',
    status: 'prepared',
    createdAt: 1,
    updatedAt: 1,
    snapshot: {
      appStore: legacyStore(),
      mockDraft: legacyDraft(),
      appStoreSha256: sha256Hex(legacyStore()),
      mockDraftSha256: sha256Hex(legacyDraft()),
    },
    errors: [],
  });
  assert.equal(isMigrationComplete(storage), false);

  const second = runProgressMigration({
    storage,
    loadResolver: () => resolver,
    now: () => 1_700_000_001_000,
    contentRelease: '2026.12.1',
  });
  assert.equal(second.status, 'migrated');
  const state = JSON.parse(storage.data[STORE_KEY]).state;
  assert.deepEqual(state.bookmarks, ['bq_000001']);
  assert.equal(storage.data[JOURNAL_KEY], undefined);
  assert.equal(isMigrationComplete(storage), true);
});

test('blocked migration writes no migrated values and retains raw snapshot for export', () => {
  const raw = JSON.stringify({
    state: { bookmarks: ['polity|ch_1|0', 'polity|ch_1|9'], coins: 5 },
    version: 0,
  });
  const storage = memoryStorage({ [STORE_KEY]: raw });
  const res = runProgressMigration({ storage, loadResolver: () => resolver, now: () => 10, contentRelease: '2026.12.1' });
  assert.equal(res.status, 'blocked');
  if (res.status !== 'blocked') return;
  assert.match(res.errors.join(' '), /polity\|ch_1\|9/);
  assert.equal(storage.data[STORE_KEY], raw);
  assert.equal(storage.data[MARKER_KEY], undefined);
  const journal = JSON.parse(storage.data[JOURNAL_KEY]);
  assert.equal(journal.status, 'blocked');
  assert.equal(journal.snapshot.appStore, raw);
  const bundle = JSON.parse(buildRecoveryBundle(journal, '1.1.0'));
  assert.equal(bundle.raw.appStore, raw);
  assert.ok(bundle.conflicts.length > 0);
  // A blocked journal is not retried silently on every launch.
  const second = runProgressMigration({ storage, loadResolver: () => resolver, now: () => 11, contentRelease: '2026.12.1' });
  assert.equal(second.status, 'blocked');
  // Explicit retry still fails closed.
  const retry = runProgressMigration({ storage, loadResolver: () => resolver, now: () => 12, contentRelease: '2026.12.1', retry: true });
  assert.equal(retry.status, 'blocked');
  assert.equal(storage.data[STORE_KEY], raw);
});

test('resumes a prepared journal from its raw snapshot, ignoring partial migrated writes', () => {
  const storage = memoryStorage({ [STORE_KEY]: legacyStore(), [MOCK_DRAFT_KEY]: legacyDraft() });
  // Simulate crash after journal prepared and a partial store write.
  storage.data[JOURNAL_KEY] = JSON.stringify({
    schema: 1,
    migrationVersion: MIGRATION_VERSION,
    contentRelease: '2026.12.1',
    status: 'prepared',
    snapshot: {
      appStore: legacyStore(),
      mockDraft: legacyDraft(),
      appStoreSha256: sha256Hex(legacyStore()),
      mockDraftSha256: sha256Hex(legacyDraft()),
    },
    errors: [],
  });
  storage.data[STORE_KEY] = '{"state":{"bookmarks":["bq_000001"]},"version":0}';
  const res = runProgressMigration({ storage, loadResolver: () => resolver, now: () => 20, contentRelease: '2026.12.1' });
  assert.equal(res.status, 'migrated');
  const state = JSON.parse(storage.data[STORE_KEY]).state;
  // coins came from the snapshot, proving partial output was not used as input.
  assert.equal(state.coins, 42);
  assert.deepEqual(state.bookmarks, ['bq_000001']);
  assert.equal(JSON.parse(storage.data[MOCK_DRAFT_KEY]).sections[0].questions[0].qid, 'bq_000001');
});

test('rejects a tampered journal snapshot instead of migrating it', () => {
  const storage = memoryStorage({ [STORE_KEY]: legacyStore() });
  storage.data[JOURNAL_KEY] = JSON.stringify({
    schema: 1,
    migrationVersion: MIGRATION_VERSION,
    contentRelease: '2026.12.1',
    status: 'prepared',
    snapshot: {
      appStore: legacyStore().replace('42', '999999'),
      mockDraft: null,
      appStoreSha256: sha256Hex(legacyStore()),
      mockDraftSha256: null,
    },
    errors: [],
  });
  const res = runProgressMigration({ storage, loadResolver: () => resolver, now: () => 21, contentRelease: '2026.12.1' });
  assert.equal(res.status, 'blocked');
  assert.equal(storage.data[MARKER_KEY], undefined);
});

test('restores the raw snapshot if post-write strict validation fails', () => {
  const storage = memoryStorage({ [STORE_KEY]: legacyStore(), [MOCK_DRAFT_KEY]: legacyDraft() });
  const origSet = storage.set;
  let storeWrites = 0;
  storage.set = (k, v) => {
    origSet(k, v);
    if (k === STORE_KEY) {
      storeWrites++;
      // Corrupt the value after the first migrated write to simulate a bad write.
      if (storeWrites === 1) storage.data[STORE_KEY] = '{"state":{"bookmarks":["polity|ch_1|0"]},"version":0}';
    }
  };
  const res = runProgressMigration({ storage, loadResolver: () => resolver, now: () => 30, contentRelease: '2026.12.1' });
  assert.equal(res.status, 'blocked');
  assert.equal(storage.data[STORE_KEY], legacyStore());
  assert.equal(storage.data[MOCK_DRAFT_KEY], legacyDraft());
  assert.equal(storage.data[MARKER_KEY], undefined);
});
