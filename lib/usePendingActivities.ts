// Shared, read-only derivation for the Home badge and the Reminder Centre.
// It never allocates recall cards, changes SRS state or completes tasks.

import { useMemo, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { actionableCount, deriveReminders, type ReminderSummary } from './reminders';
import { computeTodayPlan, type TodayPlanSnapshot } from './todayPlan';
import { getTodayISO } from './utils';
import type { GkSessionProgress } from './gkRecall';

export interface PendingActivities {
  summary: ReminderSummary;
  plan: TodayPlanSnapshot | null;
  planIncomplete: number;
  /** Badge count (excludes the optional new-card allowance). */
  count: number;
  gkSession: GkSessionProgress | null;
  todayISO: string;
  nowMs: number;
}

export function usePendingActivities(): PendingActivities {
  const studyRecords = useAppStore(s => s.studyRecords);
  const studyLog = useAppStore(s => s.studyLog);
  const studyPicks = useAppStore(s => s.studyPicks);
  const studyDailyTarget = useAppStore(s => s.studyDailyTarget);
  const examProfile = useAppStore(s => s.examProfile);
  const chapterStats = useAppStore(s => s.chapterStats);
  const mistakes = useAppStore(s => s.mistakes);
  const gkCards = useAppStore(s => s.gkCards);
  const gkNewSeen = useAppStore(s => s.gkNewSeen);
  const gkSettings = useAppStore(s => s.gkSettings);
  const gkSession = useAppStore(s => s.gkSession);
  // Captured once per mount: avoids calling Date.now during render while the
  // 500 ms tickers elsewhere keep due state fresh through store updates.
  const [nowMs] = useState(() => Date.now());
  const todayISO = getTodayISO();

  return useMemo(() => {
    const summary = deriveReminders({
      todayISO,
      now: nowMs,
      studyRecords,
      gkCards,
      gkNewSeen,
      gkSettings,
      activeExam: examProfile.activeExam,
    });
    const plan = computeTodayPlan({
      todayISO,
      records: studyRecords,
      log: studyLog,
      picks: studyPicks[todayISO] ?? [],
      targetChapters: studyDailyTarget,
      dailyMinutes: examProfile.dailyMinutes,
      activeExam: examProfile.activeExam,
      chapterStats,
      mistakes,
      now: nowMs,
    });
    const planIncomplete = plan?.incomplete.length ?? 0;
    return {
      summary,
      plan,
      planIncomplete,
      count: actionableCount(summary, planIncomplete),
      gkSession,
      todayISO,
      nowMs,
    };
  }, [
    nowMs,
    todayISO,
    studyRecords,
    studyLog,
    studyPicks,
    studyDailyTarget,
    examProfile,
    chapterStats,
    mistakes,
    gkCards,
    gkNewSeen,
    gkSettings,
    gkSession,
  ]);
}
