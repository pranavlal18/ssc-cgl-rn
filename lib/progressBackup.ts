// Versioned progress-backup envelope.
//
// Pure module (no React Native / Expo imports) so it runs in Node tests. The
// file backup wraps the same payload the paste/share fallback uses, with the
// app version, content release, content schema version and a SHA-256 checksum
// so a partial or edited file is rejected before anything is restored.

import { sha256Hex } from './sha256.ts';

export const BACKUP_FORMAT = 'ssc-mock-backup';
export const BACKUP_FORMAT_VERSION = 2;
export const BACKUP_FILE_PREFIX = 'ssc-mock-backup';

export interface BackupMeta {
  appVersion: string;
  contentRelease: string;
  schemaVersion: number;
}

export interface ProgressBackupEnvelope {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  appVersion: string;
  contentRelease: string;
  schemaVersion: number;
  exportedAt: string;
  checksum: string;
  payload: unknown;
}

export type ParsedBackup =
  | {
      ok: true;
      kind: 'envelope';
      envelope: ProgressBackupEnvelope;
      payload: unknown;
      warnings: string[];
    }
  | { ok: true; kind: 'legacy'; payload: unknown; warnings: string[] }
  | { ok: false; error: string };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function checksumOf(payload: unknown): string {
  return sha256Hex(JSON.stringify(payload));
}

export function buildBackupEnvelope(
  payload: unknown,
  meta: BackupMeta,
  exportedAt: string = new Date().toISOString()
): string {
  const envelope: ProgressBackupEnvelope = {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: meta.appVersion,
    contentRelease: meta.contentRelease,
    schemaVersion: meta.schemaVersion,
    exportedAt,
    checksum: checksumOf(payload),
    payload,
  };
  return JSON.stringify(envelope, null, 2);
}

export function backupFileName(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${BACKUP_FILE_PREFIX}-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(
    date.getDate()
  )}-${pad(date.getHours())}${pad(date.getMinutes())}.json`;
}

export function parseBackup(
  raw: string,
  current: { schemaVersion: number; contentRelease: string }
): ParsedBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON. Paste or pick the full backup text exactly as exported.' };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Backup must be a JSON object exported from SSC Mock.' };
  }

  if (parsed.format === BACKUP_FORMAT) {
    if (typeof parsed.formatVersion !== 'number' || !Number.isInteger(parsed.formatVersion) || parsed.formatVersion < 1) {
      return { ok: false, error: 'Backup file has an invalid format version.' };
    }
    if (parsed.formatVersion > BACKUP_FORMAT_VERSION) {
      return { ok: false, error: 'This backup was made by a newer app version. Update the app first.' };
    }
    if (typeof parsed.appVersion !== 'string' || typeof parsed.contentRelease !== 'string') {
      return { ok: false, error: 'Backup file is missing its app or content version.' };
    }
    if (typeof parsed.schemaVersion !== 'number' || !Number.isInteger(parsed.schemaVersion)) {
      return { ok: false, error: 'Backup file is missing its content schema version.' };
    }
    if (parsed.schemaVersion > current.schemaVersion) {
      return {
        ok: false,
        error: `This backup uses content schema ${parsed.schemaVersion}, newer than this app (${current.schemaVersion}). Update the app first.`,
      };
    }
    if (typeof parsed.checksum !== 'string' || !parsed.checksum) {
      return { ok: false, error: 'Backup file is missing its checksum.' };
    }
    if (!('payload' in parsed) || !isPlainObject(parsed.payload)) {
      return { ok: false, error: 'Backup file has no progress payload.' };
    }
    if (checksumOf(parsed.payload) !== parsed.checksum) {
      return { ok: false, error: 'Backup checksum does not match. The file is incomplete or was edited.' };
    }
    const warnings: string[] = [];
    if (parsed.contentRelease !== current.contentRelease) {
      warnings.push(
        `Backup content release ${parsed.contentRelease} differs from the installed release ${current.contentRelease}. Old question IDs will be matched where possible.`
      );
    }
    const envelope: ProgressBackupEnvelope = {
      format: BACKUP_FORMAT,
      formatVersion: parsed.formatVersion,
      appVersion: parsed.appVersion,
      contentRelease: parsed.contentRelease,
      schemaVersion: parsed.schemaVersion,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
      checksum: parsed.checksum,
      payload: parsed.payload,
    };
    return { ok: true, kind: 'envelope', envelope, payload: parsed.payload, warnings };
  }

  // Legacy paste/share backups: { app, version, data } or a zustand { state }.
  let payload: unknown = parsed;
  if (isPlainObject(parsed.data)) payload = parsed.data;
  else if (isPlainObject(parsed.state)) payload = parsed.state;
  if (!isPlainObject(payload)) {
    return { ok: false, error: 'No recognizable progress fields were found in this JSON.' };
  }
  return {
    ok: true,
    kind: 'legacy',
    payload,
    warnings: ['Legacy backup without a checksum. Question IDs will be migrated where possible.'],
  };
}

export interface BackupPreview {
  bookmarks: number;
  mistakes: number;
  completedSets: number;
  dormantSets: number;
  points: number | null;
  streak: number | null;
  hasMockDraft: boolean;
  appVersion: string | null;
  contentRelease: string | null;
  exportedAt: string | null;
}

function countOf(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (isPlainObject(value)) return Object.keys(value).length;
  return 0;
}

export function previewBackup(payload: unknown, envelope?: ProgressBackupEnvelope | null): BackupPreview {
  const p = isPlainObject(payload) ? payload : {};
  return {
    bookmarks: countOf(p.bookmarks),
    mistakes: countOf(p.mistakes),
    completedSets: countOf(p.completedSets),
    dormantSets: countOf(p.dormantCompletedSets),
    points:
      typeof p.points === 'number' && Number.isFinite(p.points)
        ? p.points
        : typeof p.coins === 'number' && Number.isFinite(p.coins)
          ? p.coins
          : null,
    streak: typeof p.streak === 'number' && Number.isFinite(p.streak) ? p.streak : null,
    hasMockDraft: isPlainObject(p.mockDraft),
    appVersion: envelope?.appVersion ?? null,
    contentRelease: envelope?.contentRelease ?? null,
    exportedAt: envelope?.exportedAt ?? null,
  };
}
