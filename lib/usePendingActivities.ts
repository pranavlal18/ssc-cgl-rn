// Shared, read-only derivation for the Home badge and the Reminder Centre.
// It never allocates recall cards, changes SRS state or completes tasks.

import { useMemo, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { actionableCount, deriveReminders, type ReminderSummary } from './reminders';
import { getTodayISO } from './utils';
import type { GkSessionProgress } from './gkRecall';

export interface PendingActivities {
  summary: ReminderSummary;
  /** Badge count, shared verbatim with the Reminder Centre. */
  count: number;
  gkSession: GkSessionProgress | null;
  todayISO: string;
  nowMs: number;
}

export function usePendingActivities(): PendingActivities {
  const studyRecords = useAppStore(s => s.studyRecords);
  const gkCards = useAppStore(s => s.gkCards);
  const gkNewSeen = useAppStore(s => s.gkNewSeen);
  const gkSettings = useAppStore(s => s.gkSettings);
  const gkSession = useAppStore(s => s.gkSession);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  // Captured once per mount: avoids calling Date.now during render.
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
      activeExam,
    });
    return {
      summary,
      count: actionableCount(summary),
      gkSession,
      todayISO,
      nowMs,
    };
  }, [nowMs, todayISO, studyRecords, gkCards, gkNewSeen, gkSettings, activeExam, gkSession]);
}
