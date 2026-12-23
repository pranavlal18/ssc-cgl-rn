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
  /** Due GK cards (includes overdue). */
  gkDue: number;
  /** Due GK cards whose due time is before today's local midnight. */
  gkOverdue: number;
  gkNewLeft: number;
  reminderEnabled: boolean;
  reminderTime: string;
  nextReminderAt: number | null;
}

/**
 * Badge count: work that is actually pending (due/overdue revisions, due GK
 * cards, incomplete plan items). The optional new-card allowance is excluded.
 */
export function actionableCount(summary: ReminderSummary, planIncomplete = 0): number {
  const extra = Number.isFinite(planIncomplete) ? Math.max(0, Math.floor(planIncomplete)) : 0;
  return summary.studyDue + summary.studyOverdue + summary.gkDue + extra;
}

function startOfLocalDay(todayISO: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayISO);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const ms = d.getTime();
  return Number.isFinite(ms) ? ms : null;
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

  const dueGk = dueGkQidsForExam(input.gkCards, input.now, input.activeExam);
  const gkDue = dueGk.length;
  const dayStart = startOfLocalDay(input.todayISO) ?? input.now;
  let gkOverdue = 0;
  for (const qid of dueGk) {
    if ((input.gkCards[qid]?.dueAt ?? 0) < dayStart) gkOverdue++;
  }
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
      detail: `${gkDue} card${gkDue === 1 ? '' : 's'} waiting${gkOverdue > 0 ? ` · ${gkOverdue} overdue` : ''}`,
      count: gkDue,
      route: '/study/gk-recall',
      urgency: gkOverdue > 0 ? 'overdue' : 'due',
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
    gkOverdue,
    gkNewLeft,
    reminderEnabled,
    reminderTime: input.gkSettings.reminderTime,
    nextReminderAt: reminderEnabled ? nextReminderAt(input.gkSettings.reminderTime, input.now) : null,
  };
}

// ---------------------------------------------------------------------------
// In-app reminder activity history
// ---------------------------------------------------------------------------

export type NotificationEventKind = 'scheduled' | 'rescheduled' | 'opened' | 'activity-completed';

export const NOTIFICATION_EVENT_KINDS: NotificationEventKind[] = [
  'scheduled',
  'rescheduled',
  'opened',
  'activity-completed',
];

export interface NotificationEvent {
  id: string;
  at: number;
  kind: NotificationEventKind;
  title: string;
  detail?: string;
  route?: string;
}

export const MAX_NOTIFICATION_EVENTS = 50;

function cleanString(value: unknown, max: number): string | undefined {
  return typeof value === 'string' && value.length > 0 && value.length <= max ? value : undefined;
}

/** Keep newest-first, valid, deduplicated reminder events (never delivery status). */
export function sanitizeNotificationHistory(raw: unknown): NotificationEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: NotificationEvent[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (out.length >= MAX_NOTIFICATION_EVENTS) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const e = item as Record<string, unknown>;
    const id = cleanString(e.id, 80);
    const title = cleanString(e.title, 120);
    const kind = NOTIFICATION_EVENT_KINDS.includes(e.kind as NotificationEventKind)
      ? (e.kind as NotificationEventKind)
      : null;
    const at = typeof e.at === 'number' && Number.isFinite(e.at) && e.at > 0 ? Math.floor(e.at) : 0;
    if (!id || !title || !kind || at === 0 || seen.has(id)) continue;
    seen.add(id);
    const detail = cleanString(e.detail, 200);
    const route = cleanString(e.route, 120);
    out.push({
      id,
      at,
      kind,
      title,
      ...(detail ? { detail } : {}),
      ...(route && route.startsWith('/') ? { route } : {}),
    });
  }
  return out.sort((a, b) => b.at - a.at);
}
