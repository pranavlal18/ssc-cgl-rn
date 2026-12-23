// Today's study plan assembled from the real content catalogue and the
// student's persisted picks/records/log. Read-only: never marks anything done.

import { DATA } from './data';
import {
  completedTodayKeys,
  getStudyCatalog,
  getTodayPlan,
  type PlannedChapter,
  type StudyLog,
  type StudyRecord,
  type TodayPlanResult,
} from './study';
import { rankWeakChapters, type ChapterStat, type WeakChapter } from './stats';
import type { MistakeLike } from './contentIds';
import { hashString } from './utils';

export interface TodayPlanInput {
  todayISO: string;
  records: Record<string, StudyRecord>;
  log: StudyLog;
  picks: string[];
  targetChapters: number;
  dailyMinutes: number;
  activeExam: 'ssc_cgl' | 'rrb_ntpc_sm' | 'both';
  chapterStats: Record<string, ChapterStat>;
  mistakes: Record<string, MistakeLike>;
  /** Reference clock for weak-chapter ranking (defaults inside rankWeakChapters). */
  now?: number;
}

export interface TodayPlanSnapshot {
  plan: TodayPlanResult;
  /** Plan items not yet acted on today. */
  incomplete: PlannedChapter[];
  completed: Set<string>;
  weakChapters: WeakChapter[];
}

/** Null until the content catalogue is loaded. */
export function computeTodayPlan(input: TodayPlanInput): TodayPlanSnapshot | null {
  if (DATA.bank.topics.length === 0) return null;
  const catalog = getStudyCatalog(
    { bankTopics: DATA.bank.topics, aptSubjects: DATA.aptitude.subjects },
    input.activeExam
  );
  const weakChapters = rankWeakChapters(
    { chapterStats: input.chapterStats, mistakes: input.mistakes, now: input.now },
    10
  );
  const roll = hashString(input.todayISO) % 97;
  const plan = getTodayPlan(
    {
      todayISO: input.todayISO,
      records: input.records,
      log: input.log,
      catalog,
      weakChapters,
      roll,
    },
    input.dailyMinutes,
    input.targetChapters,
    input.picks
  );
  const completed = completedTodayKeys(input.log, input.todayISO);
  const incomplete = plan.items.filter(item => !completed.has(item.key));
  return { plan, incomplete, completed, weakChapters };
}
