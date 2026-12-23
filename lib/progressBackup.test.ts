import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  backupFileName,
  buildBackupEnvelope,
  parseBackup,
  previewBackup,
} from './progressBackup.ts';

const meta = { appVersion: '1.2.0', contentRelease: '2026.12.1', schemaVersion: 3 };
const current = { schemaVersion: 3, contentRelease: '2026.12.1' };
const payload = {
  bookmarks: ['bq_000001'],
  mistakes: { bq_000002: { count: 2, lastWrong: 5 } },
  completedSets: { 'ceS2:polity|ch_1:bq_000001,bq_000002': true },
  coins: 10,
  streak: 2,
};

test('envelope round-trips with metadata and a verified checksum', () => {
  const raw = buildBackupEnvelope(payload, meta, '2026-01-02T03:04:05.000Z');
  const parsed = JSON.parse(raw);
  assert.equal(parsed.format, BACKUP_FORMAT);
  assert.equal(parsed.formatVersion, BACKUP_FORMAT_VERSION);
  assert.equal(parsed.appVersion, '1.2.0');
  assert.equal(parsed.contentRelease, '2026.12.1');
  assert.equal(parsed.schemaVersion, 3);
  assert.equal(parsed.exportedAt, '2026-01-02T03:04:05.000Z');
  const result = parseBackup(raw, current);
  assert.ok(result.ok);
  assert.equal(result.kind, 'envelope');
  assert.deepEqual(result.payload, payload);
  assert.deepEqual(result.warnings, []);
});

test('edited or truncated payloads fail the checksum before restore', () => {
  const raw = buildBackupEnvelope(payload, meta);
  const tampered = raw.replace('"coins": 10', '"coins": 999999');
  assert.notEqual(tampered, raw);
  const result = parseBackup(tampered, current);
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /checksum/i);
});

test('a newer backup format or content schema is refused', () => {
  const future = JSON.parse(buildBackupEnvelope(payload, meta));
  future.formatVersion = BACKUP_FORMAT_VERSION + 1;
  const r1 = parseBackup(JSON.stringify(future), current);
  assert.equal(r1.ok, false);
  if (!r1.ok) assert.match(r1.error, /newer app version/);

  const futureSchema = JSON.parse(buildBackupEnvelope(payload, meta));
  futureSchema.schemaVersion = 4;
  const r2 = parseBackup(JSON.stringify(futureSchema), current);
  assert.equal(r2.ok, false);
  if (!r2.ok) assert.match(r2.error, /newer than this app/);
});

test('older content releases parse with a warning instead of failing', () => {
  const raw = buildBackupEnvelope(payload, { ...meta, contentRelease: '2025.01.1' });
  const result = parseBackup(raw, current);
  assert.ok(result.ok);
  assert.equal(result.kind, 'envelope');
  assert.equal(result.warnings.length, 1);
});

test('legacy paste backups are detected and flagged as unchecksummed', () => {
  const legacy = JSON.stringify({ app: 'ssc-mock', version: 1, exportedAt: 'x', data: payload });
  const result = parseBackup(legacy, current);
  assert.ok(result.ok);
  assert.equal(result.kind, 'legacy');
  assert.deepEqual(result.payload, payload);
  assert.equal(result.warnings.length, 1);

  const zustand = parseBackup(JSON.stringify({ state: payload, version: 0 }), current);
  assert.ok(zustand.ok);
  assert.equal(zustand.kind, 'legacy');
  assert.deepEqual(zustand.payload, payload);
});

test('malformed JSON and non-object backups are rejected', () => {
  assert.equal(parseBackup('not json', current).ok, false);
  assert.equal(parseBackup('[]', current).ok, false);
  assert.equal(parseBackup('null', current).ok, false);
});

test('preview summarizes the payload and envelope metadata', () => {
  const raw = buildBackupEnvelope(payload, meta);
  const result = parseBackup(raw, current);
  assert.ok(result.ok);
  const preview = previewBackup(result.payload, result.kind === 'envelope' ? result.envelope : null);
  assert.equal(preview.bookmarks, 1);
  assert.equal(preview.mistakes, 1);
  assert.equal(preview.completedSets, 1);
  assert.equal(preview.dormantSets, 0);
  assert.equal(preview.points, 10);
  assert.equal(preview.streak, 2);
  assert.equal(preview.hasMockDraft, false);
  assert.equal(preview.appVersion, '1.2.0');
});

test('backup file names are filesystem-safe and dated', () => {
  const name = backupFileName(new Date(2026, 11, 23, 9, 5));
  assert.equal(name, 'ssc-mock-backup-20261223-0905.json');
  assert.match(name, /^[A-Za-z0-9._-]+$/);
});
