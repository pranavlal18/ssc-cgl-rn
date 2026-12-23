// Reminder Centre derivation: a live view of outstanding revision work.
//
// This is deliberately NOT a notification inbox. Nothing here is stored: items
// come from Study Tracker records and GK Recall SRS state, so dismissing or
// clearing an OS notification can never complete a task or cancel a recurring
// reminder.

import { daysBetweenISO, getStudyStatus, type StudyRecord } from './study.ts';
import {
  dueGkQidsForExam,
  newGkRemaining,
  nextReminderAt,
  type GkCardEntry,
  type GkRecallSettings,
} from './gkRecall.ts';

export type ReminderKind = 'study-overdue' | 'study-due' | 'gk-due' | 'gk-new';

export interface ReminderItem {
  id: ReminderKind;
  kind: ReminderKind;
  title: string;
  detail: string;
  count: number;
  route: string;
  urgency: 'overdue' | 'due' | 'today';
}

export interface ReminderInput {
  todayISO: string;
  now: number;
  studyRecords: Record<string, StudyRecord>;
  gkCards: Record<string, GkCardEntry>;
  gkNewSeen: Record<string, number>;
  gkSettings: GkRecallSettings;
  /** Hides English chapters for Railway-only prep, matching the Study Tracker. */
  activeExam?: 'ssc_cgl' | 'rrb_ntpc_sm' | 'both';
}

export interface ReminderSummary {
  items: ReminderItem[];
  /** All outstanding actions (due revisions + due cards + allowed new cards). */
  totalTasks: number;
  studyDue: number;
  studyOverdue: number;
  gkDue: number;
  gkNewLeft: number;
  reminderEnabled: boolean;
  reminderTime: string;
  nextReminderAt: number | null;
}

export function deriveReminders(input: ReminderInput): ReminderSummary {
  let studyDue = 0;
  let studyOverdue = 0;
  for (const [key, record] of Object.entries(input.studyRecords)) {
    if (input.activeExam === 'rrb_ntpc_sm' && key.startsWith('english|')) continue;
    const status = getStudyStatus(record, input.todayISO);
    if (status.state !== 'due') continue;
    const overdueDays = daysBetweenISO(record.nextReviewOn, input.todayISO);
    if (overdueDays > 0) studyOverdue++;
    else studyDue++;
  }

  const gkDue = dueGkQidsForExam(input.gkCards, input.now, input.activeExam).length;
  const gkNewLeft = newGkRemaining(input.gkSettings, input.gkNewSeen[input.todayISO] ?? 0);

  const items: ReminderItem[] = [];
  if (studyOverdue > 0) {
    items.push({
      id: 'study-overdue',
      kind: 'study-overdue',
      title: 'Overdue revisions',
      detail: `${studyOverdue} chapter${studyOverdue === 1 ? '' : 's'} past the revision date`,
      count: studyOverdue,
      route: '/study/tracker',
      urgency: 'overdue',
    });
  }
  if (studyDue > 0) {
    items.push({
      id: 'study-due',
      kind: 'study-due',
      title: 'Revisions due today',
      detail: `${studyDue} chapter${studyDue === 1 ? '' : 's'} ready for revision`,
      count: studyDue,
      route: '/study/tracker',
      urgency: 'due',
    });
  }
  if (gkDue > 0) {
    items.push({
      id: 'gk-due',
      kind: 'gk-due',
      title: 'GK Recall cards due',
      detail: `${gkDue} card${gkDue === 1 ? '' : 's'} waiting in spaced repetition`,
      count: gkDue,
      route: '/study/gk-recall',
      urgency: 'due',
    });
  }
  if (gkNewLeft > 0) {
    items.push({
      id: 'gk-new',
      kind: 'gk-new',
      title: 'New GK cards',
      detail: `${gkNewLeft} new card${gkNewLeft === 1 ? '' : 's'} left today`,
      count: gkNewLeft,
      route: '/study/gk-recall',
      urgency: 'today',
    });
  }

  const reminderEnabled = input.gkSettings.reminderEnabled;
  return {
    items,
    totalTasks: studyDue + studyOverdue + gkDue + gkNewLeft,
    studyDue,
    studyOverdue,
    gkDue,
    gkNewLeft,
    reminderEnabled,
    reminderTime: input.gkSettings.reminderTime,
    nextReminderAt: reminderEnabled ? nextReminderAt(input.gkSettings.reminderTime, input.now) : null,
  };
}
