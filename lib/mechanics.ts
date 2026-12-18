import { Question } from './data';
import { hashString, seededIndices } from './utils';

export const NORMAL_SET_SIZE = 10;
export const LAST_SET_SIZE = 20;
export const PASSAGE_GROUP_THRESHOLD = 0.8;

/**
 * Split a chapter's questions into sets (matches the original `buildSets`):
 * - 0 questions -> []
 * - at most 20 questions -> one set
 * - otherwise 10 per set, with the remaining (<= 20) questions as the last set
 * - exception (only for chapters with more than 20 questions): when at least
 *   80% of questions carry a passageGroup, every passage group becomes its own
 *   set in order of first appearance (solo questions become single-question sets).
 */
export function buildSets(questions: Question[]): number[][] {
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

export function getChapterSetCount(questions: Question[]): number {
  return buildSets(questions).length;
}

export function estimateSetCount(totalQuestions: number): number {
  if (totalQuestions <= 0) return 0;
  if (totalQuestions <= LAST_SET_SIZE) return 1;
  return Math.floor((totalQuestions - 11) / NORMAL_SET_SIZE) + 1;
}

export interface CoinBreakdownItem {
  label: string;
  amount: number;
}

export interface SessionReward {
  coins: number;
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
  accuracy: number;
  maxStreak: number;
  breakdown: CoinBreakdownItem[];
}

export interface CoinOptions {
  /**
   * Original `opts` gate: when true (set already completed) every coin award
   * is skipped and only the counts/accuracy are returned.
   */
  alreadyCompleted?: boolean;
  /** Mock tests never award coins. */
  isMock?: boolean;
}

/**
 * Exact coin rules from MECHANICS.md / the original's `calculateSessionCoins`:
 * - correct +10, wrong -3
 * - streak bonus at exactly 3 (+5), 5 (+10), 10 (+25), then every further
 *   multiple of 10 (+25)
 * - set complete +20
 * - accuracy >= 80% (and < 100%) +30; accuracy = 100% +50
 * - accuracy starts at 1 and is only recomputed when there is more than one
 *   answer (so a 0/1-answer session keeps accuracy = 1).
 */
export function calculateSessionCoins(
  answers: (number | null)[],
  questions: Question[],
  opts: CoinOptions = {}
): SessionReward {
  const gated = !!opts.alreadyCompleted || !!opts.isMock;
  let coins = 0;
  let streak = 0;
  let maxStreak = 0;
  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  const breakdown: CoinBreakdownItem[] = [];

  for (let i = 0; i < answers.length; i++) {
    const ans = answers[i];
    const q = questions[i];
    if (ans === null || ans === undefined || !q) {
      skipped++;
      continue;
    }
    if (ans === q.answer) {
      correct++;
      streak++;
      if (streak > maxStreak) maxStreak = streak;
      if (gated) continue;
      coins += 10;
      breakdown.push({ label: 'Correct answer', amount: 10 });
      if (streak === 3) {
        coins += 5;
        breakdown.push({ label: '3-answer streak', amount: 5 });
      }
      if (streak === 5) {
        coins += 10;
        breakdown.push({ label: '5-answer streak', amount: 10 });
      }
      if (streak === 10) {
        coins += 25;
        breakdown.push({ label: '10-answer streak', amount: 25 });
      }
      if (streak > 10 && streak % 10 === 0) {
        coins += 25;
        breakdown.push({ label: `${streak}-answer streak`, amount: 25 });
      }
    } else {
      wrong++;
      streak = 0;
      if (!gated) {
        coins -= 3;
        breakdown.push({ label: 'Wrong answer', amount: -3 });
      }
    }
  }

  const accuracy =
    answers.length > 0 ? Math.round((correct / answers.length) * 100) : 0;

  if (!gated) {
    coins += 20;
    breakdown.push({ label: 'Set complete', amount: 20 });
    if (accuracy === 100) {
      coins += 50;
      breakdown.push({ label: '100% accuracy', amount: 50 });
    } else if (accuracy >= 80) {
      coins += 30;
      breakdown.push({ label: '80%+ accuracy', amount: 30 });
    }
  }

  return {
    coins,
    correct,
    wrong,
    skipped,
    total: answers.length,
    accuracy,
    maxStreak,
    breakdown,
  };
}

const dailyCache = new Map<string, Question[]>();

/** Deterministic indices for the daily set; changes with the local date. */
export function pickDailyIndices(dateISO: string, total: number, count = 20): number[] {
  if (total <= 0) return [];
  const seed = (hashString(dateISO) ^ 0x85ebca6b) >>> 0;
  return seededIndices(total, count, seed);
}

/** Deterministic daily set (20 questions) that changes with the local date. */
export function getDailyQuizQuestions(dateISO: string, allQuestions: Question[], count = 20): Question[] {
  if (allQuestions.length === 0) return [];
  const key = `${dateISO}|${count}`;
  const cached = dailyCache.get(key);
  if (cached) return cached;
  const out = pickDailyIndices(dateISO, allQuestions.length, count).map(i => allQuestions[i]);
  dailyCache.set(key, out);
  return out;
}
