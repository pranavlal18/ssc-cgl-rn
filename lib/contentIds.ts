// Pure content-ID validation, alias resolution and migration transforms.
// No runtime imports: Node tests execute this file directly.

import {
  buildChapterSetKeys,
  isNewSetKey,
  isValidSetKey,
  setKeyForMembers,
} from './practiceSets.ts';

const STABLE_BANK_ID_RE = /^bq_\d{6}$/;
const STABLE_OL_ID_RE = /^ol_\d{6}$/;
const LEGACY_BANK_QID_RE = /^[^|]+\|[^|]+\|\d+$/;
const LEGACY_OL_ID_RE = /^ol:[^|]+\|[^|]+\|\d+$/;
const MAX_KEYS = 5_000;

export function isStableBankQid(value: unknown): value is string {
  return typeof value === 'string' && STABLE_BANK_ID_RE.test(value);
}

export function isStableOnelinerId(value: unknown): value is string {
  return typeof value === 'string' && STABLE_OL_ID_RE.test(value);
}

export function isLegacyBankQid(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 160 && LEGACY_BANK_QID_RE.test(value);
}

export function isLegacyOnelinerId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 160 && LEGACY_OL_ID_RE.test(value);
}

export { isNewSetKey, isValidSetKey };

export interface ResolverSource {
  /** legacy positional qid -> stable bank qid (includes retired targets). */
  bankAliases: Record<string, string>;
  /** legacy oneliner qid -> stable oneliner id. */
  onelinerAliases?: Record<string, string>;
  /** legacy practice-set key -> member-based set key. */
  setKeys: Record<string, string>;
  /** known stable bank ids (including retired ids that resolve to dormant content). */
  knownBankIds?: ReadonlySet<string>;
  knownOnelinerIds?: ReadonlySet<string>;
}

export interface ProgressResolver {
  resolveBankQid(raw: string): string | null;
  resolveOnelinerId(raw: string): string | null;
  resolveSetKey(raw: string): string | null;
  isKnownBankQid(stableId: string): boolean;
}

export function makeResolver(source: ResolverSource): ProgressResolver {
  const knownBank = source.knownBankIds ?? null;
  const knownOl = source.knownOnelinerIds ?? null;
  return {
    resolveBankQid(raw: string): string | null {
      if (isStableBankQid(raw)) {
        if (knownBank && !knownBank.has(raw)) return null;
        return raw;
      }
      if (isLegacyBankQid(raw)) {
        const mapped = source.bankAliases[raw];
        return mapped && isStableBankQid(mapped) ? mapped : null;
      }
      return null;
    },
    resolveOnelinerId(raw: string): string | null {
      if (isStableOnelinerId(raw)) {
        if (knownOl && !knownOl.has(raw)) return null;
        return raw;
      }
      if (isLegacyOnelinerId(raw)) {
        const mapped = source.onelinerAliases?.[raw];
        return mapped && isStableOnelinerId(mapped) ? mapped : null;
      }
      return null;
    },
    resolveSetKey(raw: string): string | null {
      const value: unknown = raw;
      if (isNewSetKey(value)) return value;
      if (typeof raw === 'string' && raw.startsWith('ceK_')) {
        const mapped = source.setKeys[raw];
        return mapped && isNewSetKey(mapped) ? mapped : null;
      }
      return null;
    },
    isKnownBankQid(stableId: string): boolean {
      if (!isStableBankQid(stableId)) return false;
      return knownBank ? knownBank.has(stableId) : true;
    },
  };
}

export interface MistakeLike {
  count: number;
  lastWrong: number;
  intervalDays?: number;
  nextReviewAt?: number;
  reps?: number;
}

export function mergeMistakeEntries(a: MistakeLike, b: MistakeLike): MistakeLike {
  const out: MistakeLike = {
    count: Math.min(1000, Math.max(1, Math.floor(a.count)) + Math.max(1, Math.floor(b.count))),
    lastWrong: Math.max(a.lastWrong, b.lastWrong),
  };
  const intervalDays = Math.max(a.intervalDays ?? 0, b.intervalDays ?? 0);
  if (intervalDays > 0) out.intervalDays = Math.min(365, Math.floor(intervalDays));
  const nextReviewAt = Math.max(a.nextReviewAt ?? 0, b.nextReviewAt ?? 0);
  if (nextReviewAt > 0) out.nextReviewAt = nextReviewAt;
  const reps = Math.max(a.reps ?? 0, b.reps ?? 0);
  if (reps > 0 || a.reps !== undefined || b.reps !== undefined) out.reps = Math.min(100, Math.floor(reps));
  return out;
}

export interface MigratedProgressFields {
  bookmarks: string[];
  mistakes: Record<string, MistakeLike>;
  completedSets: Record<string, true>;
  dormantCompletedSets: Record<string, true>;
  [key: string]: unknown;
}

export interface MigrationReport {
  bookmarksIn: number;
  bookmarksOut: number;
  mistakesIn: number;
  mistakesOut: number;
  completedSetsTransferred: number;
  completedSetsDormant: number;
  mergedQids: string[];
}

export type MigrationResult<T> =
  | { ok: true; value: T; report: MigrationReport }
  | { ok: false; errors: string[] };

function emptyReport(): MigrationReport {
  return {
    bookmarksIn: 0,
    bookmarksOut: 0,
    mistakesIn: 0,
    mistakesOut: 0,
    completedSetsTransferred: 0,
    completedSetsDormant: 0,
    mergedQids: [],
  };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function migratePersistedState(
  raw: unknown,
  resolver: ProgressResolver
): MigrationResult<MigratedProgressFields> {
  if (!isPlainObject(raw)) return { ok: false, errors: ['Persisted state is not an object'] };
  const errors: string[] = [];
  const report = emptyReport();

  // Bookmarks
  const bookmarks: string[] = [];
  const seenBookmarks = new Set<string>();
  if (raw.bookmarks !== undefined && raw.bookmarks !== null) {
    if (!Array.isArray(raw.bookmarks)) {
      errors.push('bookmarks is not an array');
    } else {
      for (const item of raw.bookmarks) {
        report.bookmarksIn++;
        if (typeof item !== 'string') {
          errors.push(`bookmark is not a string: ${String(item).slice(0, 60)}`);
          continue;
        }
        const mapped = resolver.resolveBankQid(item);
        if (!mapped) {
          errors.push(`unmapped bookmark qid: ${item}`);
          continue;
        }
        if (!seenBookmarks.has(mapped)) {
          seenBookmarks.add(mapped);
          bookmarks.push(mapped);
          if (bookmarks.length >= MAX_KEYS) break;
        }
      }
    }
  }
  report.bookmarksOut = bookmarks.length;

  // Mistakes
  const mistakes: Record<string, MistakeLike> = {};
  let mistakeCount = 0;
  if (raw.mistakes !== undefined && raw.mistakes !== null) {
    if (!isPlainObject(raw.mistakes)) {
      errors.push('mistakes is not an object');
    } else {
      for (const [legacyKey, value] of Object.entries(raw.mistakes)) {
        report.mistakesIn++;
        if (mistakeCount >= MAX_KEYS) break;
        if (!isPlainObject(value)) {
          errors.push(`mistake entry is invalid: ${legacyKey}`);
          continue;
        }
        const count = typeof value.count === 'number' && Number.isFinite(value.count) ? Math.floor(value.count) : 0;
        const lastWrong =
          typeof value.lastWrong === 'number' && Number.isFinite(value.lastWrong) && value.lastWrong >= 0
            ? value.lastWrong
            : 0;
        if (count <= 0) {
          errors.push(`mistake entry has invalid count: ${legacyKey}`);
          continue;
        }
        const mapped = resolver.resolveBankQid(legacyKey);
        if (!mapped) {
          errors.push(`unmapped mistake qid: ${legacyKey}`);
          continue;
        }
        const entry: MistakeLike = { count: Math.min(1000, count), lastWrong };
        if (typeof value.intervalDays === 'number' && Number.isFinite(value.intervalDays) && value.intervalDays > 0) {
          entry.intervalDays = Math.min(365, Math.floor(value.intervalDays));
        }
        if (typeof value.nextReviewAt === 'number' && Number.isFinite(value.nextReviewAt) && value.nextReviewAt > 0) {
          entry.nextReviewAt = value.nextReviewAt;
        }
        if (typeof value.reps === 'number' && Number.isFinite(value.reps) && value.reps >= 0) {
          entry.reps = Math.min(100, Math.floor(value.reps));
        }
        if (mistakes[mapped]) {
          mistakes[mapped] = mergeMistakeEntries(mistakes[mapped], entry);
          report.mergedQids.push(mapped);
        } else {
          mistakes[mapped] = entry;
          mistakeCount++;
        }
      }
    }
  }
  report.mistakesOut = Object.keys(mistakes).length;

  // Completed sets
  const completedSets: Record<string, true> = {};
  const dormantCompletedSets: Record<string, true> = {};
  if (raw.dormantCompletedSets !== undefined && raw.dormantCompletedSets !== null) {
    if (!isPlainObject(raw.dormantCompletedSets)) {
      errors.push('dormantCompletedSets is not an object');
    } else {
      for (const [key, value] of Object.entries(raw.dormantCompletedSets)) {
        if (value && typeof key === 'string' && key.length > 0 && key.length <= 400) {
          dormantCompletedSets[key] = true;
        }
      }
    }
  }
  if (raw.completedSets !== undefined && raw.completedSets !== null) {
    if (!isPlainObject(raw.completedSets)) {
      errors.push('completedSets is not an object');
    } else {
      for (const [key, value] of Object.entries(raw.completedSets)) {
        if (!value) continue;
        if (typeof key !== 'string' || key.length === 0 || key.length > 400) {
          errors.push(`invalid completed-set key: ${String(key).slice(0, 80)}`);
          continue;
        }
        const isNew = isNewSetKey(key as unknown);
        if (isNew) {
          completedSets[key] = true;
          continue;
        }
        if (key.startsWith('ceK_')) {
          const mapped = resolver.resolveSetKey(key);
          if (mapped) {
            completedSets[mapped] = true;
            report.completedSetsTransferred++;
          } else {
            // Membership changed or set disappeared: keep dormant, never transfer.
            dormantCompletedSets[key] = true;
            report.completedSetsDormant++;
          }
          continue;
        }
        errors.push(`unrecognized completed-set key: ${key}`);
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    report,
    value: {
      ...raw,
      bookmarks,
      mistakes,
      completedSets,
      dormantCompletedSets,
    },
  };
}

export interface MockDraftQuestionLike {
  qid?: string | null;
  [key: string]: unknown;
}

export interface MockDraftLike {
  sections: { id?: string; name?: string; questions: MockDraftQuestionLike[]; [key: string]: unknown }[];
  [key: string]: unknown;
}

export function migrateMockDraft(
  draft: unknown,
  resolver: ProgressResolver
): MigrationResult<MockDraftLike> {
  if (!isPlainObject(draft) || !Array.isArray(draft.sections)) {
    return { ok: false, errors: ['Mock draft is not a valid draft object'] };
  }
  const errors: string[] = [];
  const report = emptyReport();
  const sections = (draft.sections as unknown[]).map((sec, sIdx) => {
    if (!isPlainObject(sec) || !Array.isArray(sec.questions)) {
      errors.push(`mock draft section ${sIdx} is invalid`);
      return sec;
    }
    const questions = (sec.questions as unknown[]).map((rawQ, qIdx) => {
      if (!isPlainObject(rawQ)) {
        errors.push(`mock draft question ${sIdx}:${qIdx} is invalid`);
        return rawQ;
      }
      if (rawQ.qid === undefined || rawQ.qid === null || rawQ.qid === '') {
        return rawQ;
      }
      if (typeof rawQ.qid !== 'string') {
        errors.push(`mock draft question ${sIdx}:${qIdx} has a non-string qid`);
        return rawQ;
      }
      const mapped = resolver.resolveBankQid(rawQ.qid);
      if (!mapped) {
        errors.push(`unmapped mock draft qid: ${rawQ.qid}`);
        return rawQ;
      }
      return { ...rawQ, qid: mapped };
    });
    return { ...sec, questions };
  });
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, report, value: { ...draft, sections } as MockDraftLike };
}

export interface StrictValidationResult {
  ok: boolean;
  errors: string[];
}

export function validateStrictState(raw: unknown): StrictValidationResult {
  const errors: string[] = [];
  if (!isPlainObject(raw)) return { ok: false, errors: ['state is not an object'] };
  if (Array.isArray(raw.bookmarks)) {
    for (const b of raw.bookmarks) {
      if (typeof b !== 'string' || !isStableBankQid(b)) errors.push(`non-stable bookmark: ${String(b)}`);
    }
  } else if (raw.bookmarks !== undefined) {
    errors.push('bookmarks is not an array');
  }
  if (isPlainObject(raw.mistakes)) {
    for (const key of Object.keys(raw.mistakes)) {
      if (!isStableBankQid(key)) errors.push(`non-stable mistake qid: ${key}`);
    }
  } else if (raw.mistakes !== undefined) {
    errors.push('mistakes is not an object');
  }
  if (isPlainObject(raw.completedSets)) {
    for (const key of Object.keys(raw.completedSets)) {
      if (!isNewSetKey(key)) errors.push(`non-member set key: ${key}`);
    }
  } else if (raw.completedSets !== undefined) {
    errors.push('completedSets is not an object');
  }
  if (isPlainObject(raw.dormantCompletedSets)) {
    for (const key of Object.keys(raw.dormantCompletedSets)) {
      if (!key.startsWith('ceK_') && !isNewSetKey(key)) errors.push(`invalid dormant set key: ${key}`);
    }
  } else if (raw.dormantCompletedSets !== undefined) {
    errors.push('dormantCompletedSets is not an object');
  }
  return { ok: errors.length === 0, errors };
}

export interface AliasRow {
  legacyQid: string;
  stableId: string;
}

/** Build legacy-set map source from DB chapter qids in q_idx order. */
export function buildSetKeyMap(
  chapters: { topicId: string; chapterId: string; qids: string[]; passageGroups: (string | null)[] }[]
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const ch of chapters) {
    const questions = ch.qids.map((qid, i) => ({ qid, passageGroup: ch.passageGroups[i] ?? null }));
    for (const set of buildChapterSetKeys(`${ch.topicId}|${ch.chapterId}`, questions)) {
      out[set.legacyKey] = set.key;
    }
  }
  return out;
}
