// Two-stage, idempotent, crash-safe progress migration.
//
// Pure module (no React Native / Expo imports) so it can be exercised by Node
// tests and reused from the bootstrap gate. Stage 1 persists a checksummed
// snapshot of the raw legacy values; stage 2 writes migrated values, verifies
// them by reading back, records a committed journal, and only then writes the
// completion marker. A crash at any point resumes from the raw snapshot.

import { sha256Hex } from '../lib/sha256.ts';
import {
  isStableBankQid,
  migrateMockDraft,
  migratePersistedState,
  validateStrictState,
  type MigrationReport,
  type ProgressResolver,
} from '../lib/contentIds.ts';

export const STORE_KEY = 'app-store';
export const MOCK_DRAFT_KEY = 'mock_draft_v1';
export const JOURNAL_KEY = 'progress_migration_journal_v1';
export const MARKER_KEY = 'progress_migration_v1';
export const MIGRATION_VERSION = 1;

export interface SyncKeyValueStorage {
  getString(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export interface MigrationSnapshot {
  appStore: string | null;
  mockDraft: string | null;
  appStoreSha256: string | null;
  mockDraftSha256: string | null;
}

export interface MigrationJournal {
  schema: 1;
  migrationVersion: number;
  contentRelease: string;
  status: 'prepared' | 'committed' | 'blocked';
  createdAt: number;
  updatedAt: number;
  snapshot: MigrationSnapshot;
  errors: string[];
}

export interface MigrationMarker {
  version: number;
  contentRelease: string;
  completedAt: number;
}

export interface RunProgressMigrationOptions {
  storage: SyncKeyValueStorage;
  loadResolver: () => ProgressResolver;
  now: () => number;
  contentRelease: string;
  retry?: boolean;
}

export type MigrationRunResult =
  | { status: 'migrated'; report: MigrationReport | null }
  | { status: 'already_migrated' }
  | { status: 'nothing_to_migrate' }
  | { status: 'blocked'; errors: string[]; journal: MigrationJournal };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parseMarker(raw: string | null): MigrationMarker | null {
  if (!raw) return null;
  try {
    const m = JSON.parse(raw);
    if (isPlainObject(m) && typeof m.version === 'number') {
      return m as unknown as MigrationMarker;
    }
  } catch {
    // Corrupt marker is ignored; migration will be re-verified.
  }
  return null;
}

function parseJournal(raw: string | null): MigrationJournal | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw);
    if (!isPlainObject(j) || j.schema !== 1 || typeof j.migrationVersion !== 'number') return null;
    if (typeof j.contentRelease !== 'string' || typeof j.status !== 'string') return null;
    if (!['prepared', 'committed', 'blocked'].includes(j.status)) return null;
    const s = j.snapshot;
    if (!isPlainObject(s)) return null;
    const okStrOrNull = (v: unknown) => v === null || typeof v === 'string';
    if (!okStrOrNull(s.appStore) || !okStrOrNull(s.mockDraft)) return null;
    if (!okStrOrNull(s.appStoreSha256) || !okStrOrNull(s.mockDraftSha256)) return null;
    const errors = Array.isArray(j.errors) ? j.errors.filter((e): e is string => typeof e === 'string') : [];
    return {
      schema: 1,
      migrationVersion: j.migrationVersion,
      contentRelease: j.contentRelease,
      status: j.status as MigrationJournal['status'],
      createdAt: typeof j.createdAt === 'number' ? j.createdAt : 0,
      updatedAt: typeof j.updatedAt === 'number' ? j.updatedAt : 0,
      snapshot: {
        appStore: s.appStore as string | null,
        mockDraft: s.mockDraft as string | null,
        appStoreSha256: s.appStoreSha256 as string | null,
        mockDraftSha256: s.mockDraftSha256 as string | null,
      },
      errors,
    };
  } catch {
    return null;
  }
}

export function readMigrationJournal(storage: SyncKeyValueStorage): MigrationJournal | null {
  return parseJournal(storage.getString(JOURNAL_KEY));
}

export function isMigrationComplete(storage: SyncKeyValueStorage): boolean {
  const marker = parseMarker(storage.getString(MARKER_KEY));
  if (!marker || marker.version < MIGRATION_VERSION) return false;
  // A leftover journal means the last run may not have finished cleanly, so the
  // marker alone is not trusted (the store write could have been lost).
  return storage.getString(JOURNAL_KEY) === null;
}

function snapshotIntegrity(snapshot: MigrationSnapshot): string[] {
  const errors: string[] = [];
  if (snapshot.appStore !== null) {
    if (!snapshot.appStoreSha256) errors.push('Journal snapshot is missing the app-store checksum');
    else if (sha256Hex(snapshot.appStore) !== snapshot.appStoreSha256) {
      errors.push('Journal snapshot checksum mismatch for app-store');
    }
  } else if (snapshot.appStoreSha256 !== null) {
    errors.push('Journal snapshot has an app-store checksum without data');
  }
  if (snapshot.mockDraft !== null) {
    if (!snapshot.mockDraftSha256) errors.push('Journal snapshot is missing the mock-draft checksum');
    else if (sha256Hex(snapshot.mockDraft) !== snapshot.mockDraftSha256) {
      errors.push('Journal snapshot checksum mismatch for mock-draft');
    }
  } else if (snapshot.mockDraftSha256 !== null) {
    errors.push('Journal snapshot has a mock-draft checksum without data');
  }
  return errors;
}

function validateStrictDraft(draft: unknown): string[] {
  const errors: string[] = [];
  if (!isPlainObject(draft) || !Array.isArray(draft.sections)) {
    return ['mock draft is not a valid draft object'];
  }
  (draft.sections as unknown[]).forEach((sec, sIdx) => {
    if (!isPlainObject(sec) || !Array.isArray(sec.questions)) {
      errors.push(`mock draft section ${sIdx} is invalid`);
      return;
    }
    (sec.questions as unknown[]).forEach((q, qIdx) => {
      if (!isPlainObject(q)) {
        errors.push(`mock draft question ${sIdx}:${qIdx} is invalid`);
        return;
      }
      if (q.qid === undefined || q.qid === null || q.qid === '') return;
      if (!isStableBankQid(q.qid)) {
        errors.push(`mock draft question ${sIdx}:${qIdx} has a non-stable qid: ${String(q.qid)}`);
      }
    });
  });
  return errors;
}

function serializeSnapshot(storage: SyncKeyValueStorage, now: number, contentRelease: string): MigrationSnapshot {
  const appStore = storage.getString(STORE_KEY);
  const mockDraft = storage.getString(MOCK_DRAFT_KEY);
  return {
    appStore,
    mockDraft,
    appStoreSha256: appStore === null ? null : sha256Hex(appStore),
    mockDraftSha256: mockDraft === null ? null : sha256Hex(mockDraft),
  };
}

function makeJournal(
  snapshot: MigrationSnapshot,
  status: MigrationJournal['status'],
  contentRelease: string,
  now: number,
  errors: string[] = [],
  createdAt?: number
): MigrationJournal {
  return {
    schema: 1,
    migrationVersion: MIGRATION_VERSION,
    contentRelease,
    status,
    createdAt: createdAt ?? now,
    updatedAt: now,
    snapshot,
    errors,
  };
}

function writeJournal(storage: SyncKeyValueStorage, journal: MigrationJournal): void {
  storage.set(JOURNAL_KEY, JSON.stringify(journal));
}

export function buildRecoveryBundle(journal: MigrationJournal, appVersion: string): string {
  return JSON.stringify({
    schema: 1,
    kind: 'ssc-mock-migration-recovery',
    appVersion,
    migrationVersion: journal.migrationVersion,
    contentRelease: journal.contentRelease,
    status: journal.status,
    errors: journal.errors,
    conflicts: journal.errors,
    exportedAt: new Date(journal.updatedAt || 0).toISOString(),
    raw: {
      appStore: journal.snapshot.appStore,
      mockDraft: journal.snapshot.mockDraft,
      appStoreSha256: journal.snapshot.appStoreSha256,
      mockDraftSha256: journal.snapshot.mockDraftSha256,
    },
  });
}

interface MigratedValues {
  appStoreRaw: string | null;
  mockDraftRaw: string | null;
  report: MigrationReport | null;
}

function computeMigrated(
  snapshot: MigrationSnapshot,
  resolver: ProgressResolver
): { ok: true; value: MigratedValues } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  let report: MigrationReport | null = null;
  let appStoreRaw: string | null = null;
  let mockDraftRaw: string | null = null;

  if (snapshot.appStore !== null) {
    try {
      const parsed = JSON.parse(snapshot.appStore);
      if (!isPlainObject(parsed) || !isPlainObject(parsed.state)) {
        errors.push('Persisted app store is not a valid zustand payload');
      } else {
        const res = migratePersistedState(parsed.state, resolver);
        if (!res.ok) {
          errors.push(...res.errors);
        } else {
          report = res.report;
          const strict = validateStrictState(res.value);
          if (!strict.ok) errors.push(...strict.errors);
          appStoreRaw = JSON.stringify({ ...parsed, state: res.value });
        }
      }
    } catch {
      errors.push('Persisted app store is not valid JSON');
    }
  }

  if (snapshot.mockDraft !== null) {
    try {
      const parsed = JSON.parse(snapshot.mockDraft);
      if (parsed === null) {
        mockDraftRaw = snapshot.mockDraft;
      } else {
        const res = migrateMockDraft(parsed, resolver);
        if (!res.ok) {
          errors.push(...res.errors);
        } else {
          const strict = validateStrictDraft(res.value);
          if (strict.length > 0) errors.push(...strict);
          mockDraftRaw = JSON.stringify(res.value);
        }
      }
    } catch {
      errors.push('Persisted mock draft is not valid JSON');
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { appStoreRaw, mockDraftRaw, report } };
}

function restoreSnapshot(storage: SyncKeyValueStorage, snapshot: MigrationSnapshot): void {
  try {
    if (snapshot.appStore === null) storage.remove(STORE_KEY);
    else storage.set(STORE_KEY, snapshot.appStore);
  } catch {
    // Best effort; journal still holds the raw snapshot for recovery.
  }
  try {
    if (snapshot.mockDraft === null) storage.remove(MOCK_DRAFT_KEY);
    else storage.set(MOCK_DRAFT_KEY, snapshot.mockDraft);
  } catch {
    // Best effort.
  }
}

function verifyPersisted(
  storage: SyncKeyValueStorage,
  expected: MigratedValues
): string[] {
  const errors: string[] = [];
  if (expected.appStoreRaw !== null) {
    const raw = storage.getString(STORE_KEY);
    if (raw !== expected.appStoreRaw) {
      errors.push('Post-write verification failed for app-store');
    } else {
      try {
        const parsed = JSON.parse(raw);
        if (!isPlainObject(parsed) || !isPlainObject(parsed.state)) {
          errors.push('Post-write app-store payload is invalid');
        } else {
          const strict = validateStrictState(parsed.state);
          if (!strict.ok) errors.push(...strict.errors);
        }
      } catch {
        errors.push('Post-write app-store payload is not valid JSON');
      }
    }
  }
  if (expected.mockDraftRaw !== null) {
    const raw = storage.getString(MOCK_DRAFT_KEY);
    if (raw !== expected.mockDraftRaw) {
      errors.push('Post-write verification failed for mock-draft');
    } else {
      try {
        const parsed = JSON.parse(raw);
        errors.push(...validateStrictDraft(parsed));
      } catch {
        errors.push('Post-write mock-draft payload is not valid JSON');
      }
    }
  }
  return errors;
}

function blockedResult(
  storage: SyncKeyValueStorage,
  journal: MigrationJournal
): MigrationRunResult {
  try {
    writeJournal(storage, journal);
  } catch {
    // The caller still receives the in-memory journal and errors.
  }
  return { status: 'blocked', errors: journal.errors, journal };
}

export function runProgressMigration(options: RunProgressMigrationOptions): MigrationRunResult {
  const { storage, loadResolver, now, contentRelease, retry } = options;
  const marker = parseMarker(storage.getString(MARKER_KEY));
  const journalRaw = storage.getString(JOURNAL_KEY);
  let journal: MigrationJournal | null = parseJournal(journalRaw);
  const timestamp = now();

  if (marker && marker.version >= MIGRATION_VERSION && journalRaw === null) {
    return { status: 'already_migrated' };
  }

  if (journalRaw !== null && journal === null) {
    const snapshot = serializeSnapshot(storage, timestamp, contentRelease);
    const blocked = makeJournal(snapshot, 'blocked', contentRelease, timestamp, [
      'Migration journal is corrupted and could not be parsed',
    ]);
    return blockedResult(storage, blocked);
  }

  if (journal) {
    if (journal.migrationVersion !== MIGRATION_VERSION) {
      const errors = [
        `Unsupported migration journal version ${journal.migrationVersion} (expected ${MIGRATION_VERSION})`,
      ];
      const blocked = makeJournal(
        journal.snapshot,
        'blocked',
        contentRelease,
        timestamp,
        errors,
        journal.createdAt
      );
      return blockedResult(storage, blocked);
    }

    if (journal.status === 'blocked' && !retry) {
      return { status: 'blocked', errors: journal.errors, journal };
    }

    if (journal.status === 'committed') {
      // Crash after journal commit but before marker: confirm persisted values
      // are strict-valid, then write the marker.
      const integrity = snapshotIntegrity(journal.snapshot);
      if (integrity.length > 0) {
        const blocked = makeJournal(
          journal.snapshot,
          'blocked',
          contentRelease,
          timestamp,
          integrity,
          journal.createdAt
        );
        return blockedResult(storage, blocked);
      }
      const migrated = computeMigrated(journal.snapshot, loadResolver());
      if (!migrated.ok) {
        const blocked = makeJournal(
          journal.snapshot,
          'blocked',
          contentRelease,
          timestamp,
          migrated.errors,
          journal.createdAt
        );
        return blockedResult(storage, blocked);
      }
      const verifyErrors = verifyPersisted(storage, migrated.value);
      if (verifyErrors.length > 0) {
        restoreSnapshot(storage, journal.snapshot);
        const blocked = makeJournal(
          journal.snapshot,
          'blocked',
          contentRelease,
          timestamp,
          verifyErrors,
          journal.createdAt
        );
        return blockedResult(storage, blocked);
      }
      try {
        storage.set(
          MARKER_KEY,
          JSON.stringify({
            version: MIGRATION_VERSION,
            contentRelease,
            completedAt: timestamp,
          } satisfies MigrationMarker)
        );
      } catch {
        return { status: 'blocked', errors: ['Could not persist migration marker'], journal };
      }
      try {
        storage.remove(JOURNAL_KEY);
      } catch {
        // Keeping the committed journal only forces one extra verification launch.
      }
      return { status: 'already_migrated' };
    }

    // Prepared or explicit retry: the snapshot is the only trusted input.
    const integrity = snapshotIntegrity(journal.snapshot);
    if (integrity.length > 0) {
      const blocked = makeJournal(
        journal.snapshot,
        'blocked',
        contentRelease,
        timestamp,
        integrity,
        journal.createdAt
      );
      return blockedResult(storage, blocked);
    }

    return applyMigration(storage, journal, loadResolver, timestamp, contentRelease);
  }

  // No journal: capture the raw values currently on disk.
  const snapshot = serializeSnapshot(storage, timestamp, contentRelease);
  if (snapshot.appStore === null && snapshot.mockDraft === null) {
    // Nothing legacy to migrate (fresh install): record completion so later
    // launches skip the gate. New data is written directly in the new format.
    try {
      storage.set(
        MARKER_KEY,
        JSON.stringify({
          version: MIGRATION_VERSION,
          contentRelease,
          completedAt: timestamp,
        } satisfies MigrationMarker)
      );
    } catch {
      // Still safe: the next launch simply re-runs an empty migration.
    }
    return { status: 'nothing_to_migrate' };
  }
  const prepared = makeJournal(snapshot, 'prepared', contentRelease, timestamp);
  try {
    writeJournal(storage, prepared);
  } catch {
    return {
      status: 'blocked',
      errors: ['Could not persist migration journal snapshot'],
      journal: prepared,
    };
  }
  return applyMigration(storage, prepared, loadResolver, timestamp, contentRelease);
}

function applyMigration(
  storage: SyncKeyValueStorage,
  journal: MigrationJournal,
  loadResolver: () => ProgressResolver,
  timestamp: number,
  contentRelease: string
): MigrationRunResult {
  let resolver: ProgressResolver;
  try {
    resolver = loadResolver();
  } catch {
    const errors = ['Content database resolver is unavailable'];
    const blocked = makeJournal(
      journal.snapshot,
      'blocked',
      contentRelease,
      timestamp,
      errors,
      journal.createdAt
    );
    return blockedResult(storage, blocked);
  }

  const migrated = computeMigrated(journal.snapshot, resolver);
  if (!migrated.ok) {
    const blocked = makeJournal(
      journal.snapshot,
      'blocked',
      contentRelease,
      timestamp,
      migrated.errors,
      journal.createdAt
    );
    return blockedResult(storage, blocked);
  }

  try {
    if (migrated.value.appStoreRaw !== null) {
      storage.set(STORE_KEY, migrated.value.appStoreRaw);
    }
    if (migrated.value.mockDraftRaw !== null) {
      storage.set(MOCK_DRAFT_KEY, migrated.value.mockDraftRaw);
    }
  } catch {
    restoreSnapshot(storage, journal.snapshot);
    const blocked = makeJournal(
      journal.snapshot,
      'blocked',
      contentRelease,
      timestamp,
      ['Could not persist migrated progress values'],
      journal.createdAt
    );
    return blockedResult(storage, blocked);
  }

  const verifyErrors = verifyPersisted(storage, migrated.value);
  if (verifyErrors.length > 0) {
    restoreSnapshot(storage, journal.snapshot);
    const blocked = makeJournal(
      journal.snapshot,
      'blocked',
      contentRelease,
      timestamp,
      verifyErrors,
      journal.createdAt
    );
    return blockedResult(storage, blocked);
  }

  const committed = makeJournal(
    journal.snapshot,
    'committed',
    contentRelease,
    timestamp,
    [],
    journal.createdAt
  );
  try {
    writeJournal(storage, committed);
    storage.set(
      MARKER_KEY,
      JSON.stringify({
        version: MIGRATION_VERSION,
        contentRelease,
        completedAt: timestamp,
      } satisfies MigrationMarker)
    );
  } catch {
    return {
      status: 'blocked',
      errors: ['Could not persist migration completion marker'],
      journal: committed,
    };
  }
  try {
    storage.remove(JOURNAL_KEY);
  } catch {
    // Keeping the committed journal only forces one extra verification launch.
  }
  return { status: 'migrated', report: migrated.value.report };
}
