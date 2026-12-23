// Content-database-backed ProgressResolver used during progress migration and
// backup import. Pure validation/transform logic lives in lib/contentIds.ts.

import {
  isNewSetKey,
  isStableBankQid,
  isStableOnelinerId,
  type ProgressResolver,
} from './contentIds';
import {
  bankQidExists,
  bankStableIdKnown,
  getBankChapterSetSource,
  lookupLegacyAlias,
  onelinerQidExists,
} from './data';
import { buildChapterSetKeys } from './practiceSets';

// Topic ids may contain underscores (`famous_people`); chapter ids are `ch_N`.
const LEGACY_SET_KEY_RE = /^ceK_(.+)_(ch_\d+)_set(\d+)$/;
const MAX_SET_KEY_CACHE = 2_000;

export function createDbProgressResolver(): ProgressResolver {
  const setKeyCache = new Map<string, string | null>();
  return {
    resolveBankQid(raw: string): string | null {
      if (isStableBankQid(raw)) return bankStableIdKnown(raw) ? raw : null;
      const alias = lookupLegacyAlias(raw);
      if (!alias || alias.kind !== 'bank' || !isStableBankQid(alias.stableId)) return null;
      return alias.stableId;
    },
    resolveOnelinerId(raw: string): string | null {
      if (isStableOnelinerId(raw)) return onelinerQidExists(raw) ? raw : null;
      const alias = lookupLegacyAlias(raw);
      if (!alias || alias.kind !== 'oneliner' || !isStableOnelinerId(alias.stableId)) return null;
      return alias.stableId;
    },
    resolveSetKey(raw: string): string | null {
      const value: unknown = raw;
      if (isNewSetKey(value)) return value;
      if (typeof raw !== 'string' || !raw.startsWith('ceK_')) return null;
      const cached = setKeyCache.get(raw);
      if (cached !== undefined) return cached;
      let mapped: string | null = null;
      const match = LEGACY_SET_KEY_RE.exec(raw);
      if (match) {
        const topicId = match[1];
        const chapterId = match[2];
        const setIndex = Number(match[3]);
        const source = getBankChapterSetSource(topicId, chapterId);
        if (source) {
          const sets = buildChapterSetKeys(`${topicId}|${chapterId}`, source);
          const set = sets.find(s => s.index === setIndex);
          if (set) mapped = set.key;
        }
      }
      if (setKeyCache.size >= MAX_SET_KEY_CACHE) {
        const oldest = setKeyCache.keys().next().value;
        if (oldest !== undefined) setKeyCache.delete(oldest);
      }
      setKeyCache.set(raw, mapped);
      return mapped;
    },
    isKnownBankQid(stableId: string): boolean {
      return isStableBankQid(stableId) && bankStableIdKnown(stableId);
    },
  };
}

let sharedResolver: ProgressResolver | null = null;

/** Resolver backed by the active content database. Use after initContentDb. */
export function getDbProgressResolver(): ProgressResolver {
  if (!sharedResolver) sharedResolver = createDbProgressResolver();
  return sharedResolver;
}

/** Drop the shared resolver after the content database is re-initialized. */
export function resetDbProgressResolver(): void {
  sharedResolver = null;
}
