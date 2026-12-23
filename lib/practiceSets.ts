// Pure practice-set identity helpers. No runtime imports: Node tests execute
// this file directly with native TypeScript type stripping.

export const NORMAL_SET_SIZE = 10;
export const LAST_SET_SIZE = 20;
export const PASSAGE_GROUP_THRESHOLD = 0.8;
export const SET_KEY_PREFIX = 'ceS2:';
/** Must match the persisted-store sanitizer cap. */
export const MAX_SET_KEY_LENGTH = 400;

const STABLE_BANK_ID_RE = /^bq_\d{6}$/;
const NEW_SET_KEY_RE = /^ceS2:[^|:]+\|[^|:]+:bq_\d{6}(?:,bq_\d{6})*$/;

export interface SetQuestionLike {
  qid?: string | null;
  passageGroup?: string | null;
}

export interface ChapterSetKeys {
  index: number;
  legacyKey: string;
  key: string;
  indices: number[];
  memberIds: string[];
}

export function legacySetKey(topicId: string, chapterId: string, setIndex: number): string {
  return `ceK_${topicId}_${chapterId}_set${setIndex}`;
}

export function sortMemberIds(memberIds: readonly string[]): string[] {
  return Array.from(new Set(memberIds)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function setKeyForMembers(chapterKey: string, memberIds: readonly string[]): string {
  if (!chapterKey || chapterKey.includes(':')) {
    throw new Error(`Invalid chapter scope for set key: ${chapterKey}`);
  }
  const sorted = sortMemberIds(memberIds);
  if (sorted.length === 0) throw new Error('A practice set needs at least one member');
  for (const id of sorted) {
    if (!STABLE_BANK_ID_RE.test(id)) {
      throw new Error(`Invalid stable bank id in practice set: ${id}`);
    }
  }
  const key = `${SET_KEY_PREFIX}${chapterKey}:${sorted.join(',')}`;
  if (key.length > MAX_SET_KEY_LENGTH) {
    throw new Error(`Practice set key is too long (${key.length} > ${MAX_SET_KEY_LENGTH})`);
  }
  return key;
}

export function isValidSetKey(key: unknown): key is string {
  if (typeof key !== 'string' || key.length > MAX_SET_KEY_LENGTH) return false;
  return NEW_SET_KEY_RE.test(key);
}

export function isNewSetKey(key: unknown): key is string {
  return typeof key === 'string' && NEW_SET_KEY_RE.test(key);
}

/** Exact grouping algorithm of the released `buildSets`, returning member IDs. */
export function groupSetIndices(questions: readonly SetQuestionLike[]): number[][] {
  const total = questions.length;
  if (total === 0) return [];
  if (total <= LAST_SET_SIZE) {
    return [Array.from({ length: total }, (_, i) => i)];
  }
  const grouped = questions.filter(q => q.passageGroup != null && q.passageGroup !== '').length;
  if (grouped * 5 >= total * 4) {
    const order: string[] = [];
    const groups = new Map<string, number[]>();
    questions.forEach((q, i) => {
      const key = q.passageGroup ? String(q.passageGroup) : `__solo_${i}`;
      let arr = groups.get(key);
      if (!arr) {
        arr = [];
        groups.set(key, arr);
        order.push(key);
      }
      arr.push(i);
    });
    return order.map(k => groups.get(k)!);
  }
  const sets: number[][] = [];
  let start = 0;
  while (start < total) {
    const remaining = total - start;
    if (remaining <= LAST_SET_SIZE && sets.length > 0) {
      sets.push(Array.from({ length: remaining }, (_, k) => start + k));
      break;
    }
    const take = Math.min(NORMAL_SET_SIZE, remaining);
    sets.push(Array.from({ length: take }, (_, k) => start + k));
    start += take;
  }
  return sets;
}

export function buildChapterSetKeys(
  chapterKey: string,
  questions: readonly SetQuestionLike[]
): ChapterSetKeys[] {
  const parts = chapterKey.split('|');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error(`Invalid chapter key: ${chapterKey}`);
  }
  const [topicId, chapterId] = parts;
  const ids: string[] = [];
  for (let i = 0; i < questions.length; i++) {
    const qid = questions[i]?.qid;
    if (typeof qid !== 'string' || !STABLE_BANK_ID_RE.test(qid)) {
      throw new Error(`Question at index ${i} in ${chapterKey} has no stable bank id`);
    }
    ids.push(qid);
  }
  return groupSetIndices(questions).map((indices, index) => {
    const memberIds = indices.map(i => ids[i]);
    return {
      index,
      legacyKey: legacySetKey(topicId, chapterId, index),
      key: setKeyForMembers(chapterKey, memberIds),
      indices,
      memberIds: sortMemberIds(memberIds),
    };
  });
}

export interface LegacySetChapterInput {
  topicId: string;
  chapterId: string;
  questions: readonly SetQuestionLike[];
}

/** Map every released practice-set key to the exact member-based key. */
export function buildLegacySetMap(chapters: readonly LegacySetChapterInput[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const ch of chapters) {
    const chapterKey = `${ch.topicId}|${ch.chapterId}`;
    for (const set of buildChapterSetKeys(chapterKey, ch.questions)) {
      if (out.has(set.legacyKey)) {
        throw new Error(`Duplicate legacy practice-set key: ${set.legacyKey}`);
      }
      out.set(set.legacyKey, set.key);
    }
  }
  return out;
}
