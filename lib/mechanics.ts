import { Question } from './data';
import { hashString, seededIndices } from './utils';
import { groupSetIndices, LAST_SET_SIZE, NORMAL_SET_SIZE, PASSAGE_GROUP_THRESHOLD } from './practiceSets';

export { NORMAL_SET_SIZE, LAST_SET_SIZE, PASSAGE_GROUP_THRESHOLD };

/**
 * Split a chapter's questions into sets. Delegates to the single grouping
 * implementation in `practiceSets` so displayed set counts always match the
 * member-based set keys used for completion.
 */
export function buildSets(questions: Question[]): number[][] {
  return groupSetIndices(questions);
}

export function getChapterSetCount(questions: Question[]): number {
  return buildSets(questions).length;
}

export function estimateSetCount(totalQuestions: number): number {
  if (totalQuestions <= 0) return 0;
  if (totalQuestions <= LAST_SET_SIZE) return 1;
  return Math.floor((totalQuestions - 11) / NORMAL_SET_SIZE) + 1;
}

export interface PointBreakdownItem {
  label: string;
  amount: number;
}

export interface SessionReward {
  points: number;
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
  accuracy: number;
  maxStreak: number;
  breakdown: PointBreakdownItem[];
}

export interface PointOptions {
  /**
   * Original `opts` gate: when true (set already completed) every point award
   * is skipped and only the counts/accuracy are returned.
   */
  alreadyCompleted?: boolean;
  /** Mock tests never award points. */
  isMock?: boolean;
}

/**
 * Exact point rules from MECHANICS.md / the original's `calculateSessionPoints`:
 * - correct +10, wrong -3
 * - streak bonus at exactly 3 (+5), 5 (+10), 10 (+25), then every further
 *   multiple of 10 (+25)
 * - set complete +20
 * - accuracy >= 80% (and < 100%) +30; accuracy = 100% +50
 * - accuracy starts at 1 and is only recomputed when there is more than one
 *   answer (so a 0/1-answer session keeps accuracy = 1).
 */
export function calculateSessionPoints(
  answers: (number | null)[],
  questions: Question[],
  opts: PointOptions = {}
): SessionReward {
  const gated = !!opts.alreadyCompleted || !!opts.isMock;
  let points = 0;
  let streak = 0;
  let maxStreak = 0;
  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  const breakdown: PointBreakdownItem[] = [];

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
      points += 10;
      breakdown.push({ label: 'Correct answer', amount: 10 });
      if (streak === 3) {
        points += 5;
        breakdown.push({ label: '3-answer streak', amount: 5 });
      }
      if (streak === 5) {
        points += 10;
        breakdown.push({ label: '5-answer streak', amount: 10 });
      }
      if (streak === 10) {
        points += 25;
        breakdown.push({ label: '10-answer streak', amount: 25 });
      }
      if (streak > 10 && streak % 10 === 0) {
        points += 25;
        breakdown.push({ label: `${streak}-answer streak`, amount: 25 });
      }
    } else {
      wrong++;
      streak = 0;
      if (!gated) {
        points -= 3;
        breakdown.push({ label: 'Wrong answer', amount: -3 });
      }
    }
  }

  const accuracy =
    answers.length > 0 ? Math.round((correct / answers.length) * 100) : 0;

  if (!gated) {
    points += 20;
    breakdown.push({ label: 'Set complete', amount: 20 });
    if (accuracy === 100) {
      points += 50;
      breakdown.push({ label: '100% accuracy', amount: 50 });
    } else if (accuracy >= 80) {
      points += 30;
      breakdown.push({ label: '80%+ accuracy', amount: 30 });
    }
  }

  return {
    points,
    correct,
    wrong,
    skipped,
    total: answers.length,
    accuracy,
    maxStreak,
    breakdown,
  };
}

/** Daily quiz composition shared by the store and Home. */
export const DAILY_QUIZ_QUESTION_COUNT = 20;
export const DAILY_QUIZ_TIME_LIMIT_SEC = 15 * 60;

/** Deterministic indices for the daily set; changes with the local date. */
export function pickDailyIndices(dateISO: string, total: number, count = DAILY_QUIZ_QUESTION_COUNT): number[] {
  if (total <= 0) return [];
  const seed = (hashString(dateISO) ^ 0x85ebca6b) >>> 0;
  return seededIndices(total, count, seed);
}
