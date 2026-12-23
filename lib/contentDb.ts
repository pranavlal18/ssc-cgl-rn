// Content database installation, validation and rollback retention.
//
// The database is content-addressed (`sscmock_v3_<sha12>.db`) and the active
// file is selected by a pointer in MMKV. A new install is imported next to the
// active file, fully validated, and only then does the pointer switch, so an
// interrupted install can never leave the app without a working database.

import { Directory, File, Paths } from 'expo-file-system';
import {
  defaultDatabaseDirectory,
  deleteDatabaseAsync,
  importDatabaseFromAssetAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from 'expo-sqlite';
import manifestJson from '../assets/data/sscmock.manifest.json';
import { mmkv } from './storage';

export const CONTENT_DB_ASSET = require('../assets/data/sscmock.db');

export interface ContentManifest {
  schema: number;
  schemaVersion: number;
  contentRelease: string;
  assetFile: string;
  installFileName: string;
  bytes: number;
  sha256: string;
  tables: string[];
  counts: Record<string, number>;
  smoke: {
    bankQid: string;
    bankChapterKey: string;
    onelinerQid: string;
    legacyAlias: string;
    legacyAliasTarget: string;
  };
}

export const CONTENT_MANIFEST = manifestJson as ContentManifest;

const POINTER_KEY = 'content_db_pointer_v1';
const MIB = 1024 * 1024;
/** Fixed temp-storage cap from the release plan: 2*max(D) + C + S + R. */
export const TEMP_STORAGE_CAP_BYTES = 216 * MIB;
/** S (8 MiB) + R (8 MiB) reserves from the release plan. */
export const TEMP_STORAGE_RESERVE_BYTES = 16 * MIB;
export const ROLLBACK_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
export const ROLLBACK_MIN_LAUNCHES = 2;

const DB_NAME_RE = /^[A-Za-z0-9._-]+\.db$/;

export interface ContentDbRecord {
  name: string;
  contentRelease: string;
  schemaVersion: number;
  sha256: string;
  bytes: number;
  installedAt: number;
  /** Successful cold launches of a newer active DB while this one was the rollback. */
  launches: number;
}

export interface ContentDbPointer {
  active: ContentDbRecord | null;
  previous: ContentDbRecord | null;
}

export interface OpenedContentDb {
  db: SQLiteDatabase;
  name: string;
}

function emptyPointer(): ContentDbPointer {
  return { active: null, previous: null };
}

function isRecord(value: unknown): value is ContentDbRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.name === 'string' &&
    DB_NAME_RE.test(r.name) &&
    typeof r.contentRelease === 'string' &&
    typeof r.schemaVersion === 'number' &&
    typeof r.sha256 === 'string' &&
    typeof r.bytes === 'number' &&
    typeof r.installedAt === 'number' &&
    typeof r.launches === 'number'
  );
}

export function readPointer(): ContentDbPointer {
  try {
    const raw = mmkv.getString(POINTER_KEY);
    if (!raw) return emptyPointer();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyPointer();
    return {
      active: isRecord(parsed.active) ? parsed.active : null,
      previous: isRecord(parsed.previous) ? parsed.previous : null,
    };
  } catch {
    return emptyPointer();
  }
}

function writePointer(pointer: ContentDbPointer): void {
  mmkv.set(POINTER_KEY, JSON.stringify(pointer));
}

function contentDbDirectoryPath(): string {
  const path = defaultDatabaseDirectory;
  if (typeof path !== 'string' || path.length === 0) {
    throw new Error('SQLite database directory is unavailable on this device');
  }
  return path;
}

/** Directory object for the SQLite database folder (same folder expo-sqlite uses). */
export function contentDbDirectory(): Directory {
  const path = contentDbDirectoryPath();
  const uri = path.startsWith('file://') ? path : `file://${path.startsWith('/') ? '' : '/'}${path}`;
  return new Directory(uri);
}

function contentDbFile(name: string): File {
  return new File(contentDbDirectory(), name);
}

/** Remove stale journal/WAL sidecars so a leftover can never be applied to a fresh copy. */
function deleteDbSidecars(name: string): void {
  for (const suffix of ['-journal', '-wal', '-shm']) {
    try {
      const f = contentDbFile(`${name}${suffix}`);
      if (f.exists) f.delete();
    } catch {
      // Best effort; the next launch retries.
    }
  }
}

/** Content-addressed install name, so a new release never overwrites the active DB. */
export function contentAddressedDbName(manifest: ContentManifest = CONTENT_MANIFEST): string {
  return `sscmock_v${manifest.schemaVersion}_${manifest.sha256.slice(0, 12)}.db`;
}

function checkOpenedDb(db: SQLiteDatabase): string[] {
  const errors: string[] = [];
  const expected = CONTENT_MANIFEST;
  try {
    const quick = db.getFirstSync<{ quick_check: string }>('PRAGMA quick_check');
    if (!quick || quick.quick_check !== 'ok') {
      errors.push(`quick_check failed: ${quick?.quick_check ?? 'no result'}`);
    }
    const fk = db.getAllSync<Record<string, unknown>>('PRAGMA foreign_key_check');
    if (fk.length > 0) {
      errors.push(`foreign_key_check reported ${fk.length} row(s)`);
    }
    for (const fts of ['bank_q_fts', 'oneliner_fts']) {
      const exists = db.getFirstSync<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1",
        [fts]
      );
      if (exists) {
        // Read-only integrity check: does not modify the index or the file.
        db.execSync(`INSERT INTO "${fts}"("${fts}") VALUES('integrity-check')`);
      }
    }
    const metaRows = db.getAllSync<{ key: string; value: string }>('SELECT key, value FROM meta');
    const meta = new Map(metaRows.map(r => [r.key, r.value]));
    if (meta.get('schema_version') !== String(expected.schemaVersion)) {
      errors.push(`schema_version mismatch: ${meta.get('schema_version') ?? 'missing'}`);
    }
    if (meta.get('content_release') !== expected.contentRelease) {
      errors.push(`content_release mismatch: ${meta.get('content_release') ?? 'missing'}`);
    }
    for (const [table, count] of Object.entries(expected.counts)) {
      if (!/^[A-Za-z0-9_]+$/.test(table)) continue;
      const row = db.getFirstSync<{ c: number }>(`SELECT COUNT(*) AS c FROM "${table}"`);
      if (!row || row.c !== count) {
        errors.push(`row count mismatch for ${table}: ${row?.c ?? 'missing'} != ${count}`);
      }
    }
    const smoke = expected.smoke;
    const bank = db.getFirstSync<{ chapter_key: string }>(
      `SELECT c.topic_id || '|' || c.id AS chapter_key
       FROM bank_questions q JOIN bank_chapters c ON c.rowid = q.chapter_pk
       WHERE q.qid = ? LIMIT 1`,
      [smoke.bankQid]
    );
    if (!bank || bank.chapter_key !== smoke.bankChapterKey) {
      errors.push('smoke check failed for the first bank question');
    }
    const ol = db.getFirstSync<{ ok: number }>(
      'SELECT 1 AS ok FROM oneliner_items WHERE qid = ? LIMIT 1',
      [smoke.onelinerQid]
    );
    if (!ol) errors.push('smoke check failed for the first one-liner');
    const alias = db.getFirstSync<{ stable_id: string }>(
      'SELECT stable_id FROM legacy_qid_aliases WHERE legacy_qid = ? AND kind = ? LIMIT 1',
      [smoke.legacyAlias, 'bank']
    );
    if (!alias || alias.stable_id !== smoke.legacyAliasTarget) {
      errors.push('smoke check failed for the first legacy alias');
    }
  } catch (e) {
    errors.push(`database check error: ${e instanceof Error ? e.message : String(e)}`);
  }
  return errors;
}

/** Cheap metadata check used when opening the already-installed DB. */
function checkDbMeta(db: SQLiteDatabase, requireContentRelease = true): void {
  const expected = CONTENT_MANIFEST;
  const rows = db.getAllSync<{ key: string; value: string }>(
    "SELECT key, value FROM meta WHERE key IN ('schema_version', 'content_release')"
  );
  const meta = new Map(rows.map(r => [r.key, r.value]));
  if (meta.get('schema_version') !== String(expected.schemaVersion)) {
    throw new Error(`Installed content DB has schema ${meta.get('schema_version') ?? 'missing'}`);
  }
  if (requireContentRelease && meta.get('content_release') !== expected.contentRelease) {
    throw new Error(`Installed content DB has content release ${meta.get('content_release') ?? 'missing'}`);
  }
}

/** Full validation of an installed file: size, SHA-256 and database contents. */
export async function validateContentDb(name: string): Promise<string[]> {
  const errors: string[] = [];
  if (!DB_NAME_RE.test(name)) return [`Invalid database name: ${name}`];
  const file = contentDbFile(name);
  if (!file.exists) return [`Database file is missing: ${name}`];
  if (file.size !== CONTENT_MANIFEST.bytes) {
    errors.push(`size mismatch: ${file.size} != ${CONTENT_MANIFEST.bytes}`);
  }
  if (errors.length === 0) {
    try {
      const digest = (await file.digest('SHA-256')).toLowerCase();
      if (digest !== CONTENT_MANIFEST.sha256.toLowerCase()) {
        errors.push('SHA-256 mismatch');
      }
    } catch (e) {
      errors.push(`Could not hash ${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (errors.length > 0) return errors;

  let db: SQLiteDatabase | null = null;
  try {
    db = await openDatabaseAsync(name);
    errors.push(...checkOpenedDb(db));
  } catch (e) {
    errors.push(`Could not open ${name}: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    if (db) await db.closeAsync().catch(() => {});
  }
  return errors;
}

function requiredInstallBytes(pointer: ContentDbPointer): number {
  const previousBytes = Math.max(
    pointer.active?.bytes ?? 0,
    pointer.previous?.bytes ?? 0,
    CONTENT_MANIFEST.bytes
  );
  return 2 * previousBytes + TEMP_STORAGE_RESERVE_BYTES;
}

function commitInstalled(name: string, pointer: ContentDbPointer): ContentDbRecord {
  const now = Date.now();
  if (pointer.active?.name === name) {
    return pointer.active;
  }
  const record: ContentDbRecord = {
    name,
    contentRelease: CONTENT_MANIFEST.contentRelease,
    schemaVersion: CONTENT_MANIFEST.schemaVersion,
    sha256: CONTENT_MANIFEST.sha256,
    bytes: CONTENT_MANIFEST.bytes,
    installedAt: now,
    launches: 0,
  };
  const previous =
    pointer.active && pointer.active.name !== name
      ? pointer.active
      : pointer.previous && pointer.previous.name !== name
        ? pointer.previous
        : null;
  writePointer({ active: record, previous });
  return record;
}

/** Install (or revalidate) the bundled content DB and switch the pointer to it. */
export async function installContentDb(pointer: ContentDbPointer = readPointer()): Promise<ContentDbRecord> {
  const name = contentAddressedDbName();
  const target = contentDbFile(name);

  if (target.exists) {
    const errors = await validateContentDb(name);
    if (errors.length === 0) return commitInstalled(name, pointer);
    if (pointer.active?.name === name) {
      // Keep the unusable active file aside instead of destroying the only
      // copy; cleanup removes `.db.bad` files once a working DB is active.
      const aside = new File(contentDbDirectory(), `${name}.bad`);
      try {
        if (aside.exists) aside.delete();
        deleteDbSidecars(`${name}.bad`);
        target.rename(`${name}.bad`);
        deleteDbSidecars(name);
      } catch {
        // If it cannot be moved aside, let the install fail loudly below.
      }
      if (target.exists) {
        throw new Error('Could not replace the existing content database file');
      }
    } else {
      // A leftover partial install can be discarded safely.
      await deleteDatabaseAsync(name).catch(() => {});
      deleteDbSidecars(name);
    }
  }

  const required = requiredInstallBytes(pointer);
  if (required > TEMP_STORAGE_CAP_BYTES) {
    throw new Error(
      `Content update needs ${Math.ceil(required / MIB)} MiB, above the ${Math.round(
        TEMP_STORAGE_CAP_BYTES / MIB
      )} MiB budget`
    );
  }
  if (Paths.availableDiskSpace < required) {
    throw new Error(
      `Not enough free storage for the content update (needs about ${Math.ceil(required / MIB)} MiB)`
    );
  }

  await importDatabaseFromAssetAsync(name, { assetId: CONTENT_DB_ASSET });
  const errors = await validateContentDb(name);
  if (errors.length > 0) {
    await deleteDatabaseAsync(name).catch(() => {});
    deleteDbSidecars(name);
    throw new Error(`Content database failed validation: ${errors.slice(0, 3).join('; ')}`);
  }
  return commitInstalled(name, pointer);
}

/**
 * Drop the active database after it opened but could not be initialized.
 * Progress lives in MMKV, so the content DB can always be reinstalled.
 */
export async function discardActiveContentDb(): Promise<void> {
  const pointer = readPointer();
  if (!pointer.active) return;
  const name = pointer.active.name;
  await deleteDatabaseAsync(name).catch(async () => {
    try {
      const file = contentDbFile(name);
      if (file.exists) file.rename(`${name}.bad`);
    } catch {
      // Cleanup retries on the next launch.
    }
  });
  deleteDbSidecars(name);
  writePointer({
    active: null,
    previous: pointer.previous && pointer.previous.name !== name ? pointer.previous : null,
  });
}

async function tryOpenRecord(name: string): Promise<OpenedContentDb | null> {
  if (!contentDbFile(name).exists) return null;
  try {
    return { db: await openDatabaseAsync(name), name };
  } catch {
    return null;
  }
}

async function openRecordOrThrow(name: string, requireContentRelease: boolean): Promise<OpenedContentDb> {
  const db = await openDatabaseAsync(name);
  try {
    checkDbMeta(db, requireContentRelease);
  } catch (e) {
    await db.closeAsync().catch(() => {});
    throw e;
  }
  return { db, name };
}

/**
 * Open the active content DB, install a newer content release when the active
 * DB is merely outdated, fall back to the retained rollback DB only when the
 * active one is unusable, and finally install fresh. Never deletes a working
 * database, and never rolls back to older content just because a newer one is
 * available.
 */
export async function openContentDb(): Promise<OpenedContentDb> {
  const pointer = readPointer();

  if (pointer.active) {
    const activeFile = contentDbFile(pointer.active.name);
    // Cheap truncation guard: a file that cannot match the recorded size is
    // never opened (openDatabaseAsync would create a usable-looking empty DB).
    if (activeFile.exists && activeFile.size === pointer.active.bytes) {
      const opened = await tryOpenRecord(pointer.active.name);
      if (opened) {
        try {
          checkDbMeta(opened.db, true);
          return opened;
        } catch {
          // Readable but not the current schema/release: install the new content
          // and keep this DB as the rollback target.
          await opened.db.closeAsync().catch(() => {});
          const record = await installContentDb(pointer);
          return openRecordOrThrow(record.name, true);
        }
      }
    }
  }

  if (pointer.previous && pointer.previous.name !== pointer.active?.name) {
    // The rollback DB is from an older content release: schema must match, release need not.
    const prevFile = contentDbFile(pointer.previous.name);
    if (prevFile.exists && prevFile.size === pointer.previous.bytes) {
      const opened = await tryOpenRecord(pointer.previous.name);
      if (opened) {
        try {
          checkDbMeta(opened.db, false);
          writePointer({ active: pointer.previous, previous: null });
          return opened;
        } catch {
          await opened.db.closeAsync().catch(() => {});
        }
      }
    }
  }

  const record = await installContentDb(pointer);
  return openRecordOrThrow(record.name, true);
}

/** Count one successful cold launch for the retained rollback DB. */
export function recordSuccessfulLaunch(): void {
  try {
    const pointer = readPointer();
    if (!pointer.active || !pointer.previous) return;
    writePointer({
      ...pointer,
      previous: { ...pointer.previous, launches: pointer.previous.launches + 1 },
    });
  } catch {
    // Retention bookkeeping must never block startup.
  }
}

/**
 * Startup-only cleanup: remove database files that are neither active nor a
 * retained rollback, and drop the rollback once it is old enough and has seen
 * enough successful launches.
 */
export async function cleanupContentDbs(): Promise<void> {
  const pointer = readPointer();
  if (!pointer.active) return;
  const keep = new Set<string>([pointer.active.name]);
  let previous = pointer.previous;
  if (previous && previous.name !== pointer.active.name && !contentDbFile(previous.name).exists) {
    previous = null;
  }
  if (previous && previous.name !== pointer.active.name) {
    const expired =
      previous.launches >= ROLLBACK_MIN_LAUNCHES &&
      Date.now() - previous.installedAt >= ROLLBACK_RETENTION_MS;
    if (expired) previous = null;
    else keep.add(previous.name);
  } else {
    previous = null;
  }
  if (previous !== pointer.previous) {
    writePointer({ active: pointer.active, previous });
  }

  const dir = contentDbDirectory();
  if (!dir.exists) return;
  for (const entry of dir.list()) {
    const name = entry.name;
    if (name.endsWith('.db.bad')) {
      try {
        entry.delete();
        deleteDbSidecars(name.replace(/\.bad$/, ''));
      } catch {
        // Retried on the next launch.
      }
      continue;
    }
    if (!name.endsWith('.db') || keep.has(name)) continue;
    await deleteDatabaseAsync(name).catch(() => {});
  }
}
