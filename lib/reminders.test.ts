import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveReminders, actionableCount, sanitizeNotificationHistory, MAX_NOTIFICATION_EVENTS } from './reminders.ts';
import { DEFAULT_GK_SETTINGS } from './gkRecall.ts';
import type { StudyRecord } from './study.ts';

const TODAY = '2026-12-23';
const NOW = new Date(2026, 11, 23, 12, 0).getTime();
const DAY = 86_400_000;

function record(nextReviewOn: string): StudyRecord {
  return { studiedOn: '2026-12-01', lastOn: '2026-12-01', revisions: 1, nextReviewOn };
}

test('empty progress still offers the daily new-card allowance', () => {
  const s = deriveReminders({
    todayISO: TODAY,
    now: NOW,
    studyRecords: {},
    gkCards: {},
    gkNewSeen: {},
    gkSettings: DEFAULT_GK_SETTINGS,
  });
  assert.deepEqual(s.items.map(i => i.kind), ['gk-new']);
  assert.equal(s.totalTasks, 10);
  assert.equal(s.nextReminderAt, null);
});

test('overdue and due revisions are counted separately', () => {
  const s = deriveReminders({
    todayISO: TODAY,
    now: NOW,
    studyRecords: {
      'polity|ch_1': record('2026-12-20'),
      'polity|ch_2': record('2026-12-22'),
      'polity|ch_3': record(TODAY),
      'polity|ch_4': record('2026-12-30'),
    },
    gkCards: {},
    gkNewSeen: {},
    gkSettings: DEFAULT_GK_SETTINGS,
  });
  assert.equal(s.studyOverdue, 2);
  assert.equal(s.studyDue, 1);
  const overdue = s.items.find(i => i.kind === 'study-overdue');
  assert.equal(overdue?.count, 2);
  assert.equal(overdue?.urgency, 'overdue');
  assert.equal(s.items.find(i => i.kind === 'study-due')?.count, 1);
});

test('GK Recall due cards and the daily new budget feed the centre', () => {
  const s = deriveReminders({
    todayISO: TODAY,
    now: NOW,
    studyRecords: {},
    gkCards: {
      ol_000001: { box: 1, dueAt: NOW - DAY, reps: 1, lapses: 0, lastSeenAt: NOW - 2 * DAY },
      ol_000002: { box: 1, dueAt: NOW + DAY, reps: 1, lapses: 0, lastSeenAt: NOW - 2 * DAY },
    },
    gkNewSeen: { [TODAY]: 4 },
    gkSettings: { ...DEFAULT_GK_SETTINGS, dailyNewLimit: 10 },
  });
  assert.equal(s.gkDue, 1);
  assert.equal(s.gkNewLeft, 6);
  assert.equal(s.items.find(i => i.kind === 'gk-due')?.count, 1);
  assert.equal(s.items.find(i => i.kind === 'gk-new')?.count, 6);
  assert.equal(s.totalTasks, 7);
});

test('next reminder is only reported when reminders are enabled', () => {
  const disabled = deriveReminders({
    todayISO: TODAY,
    now: NOW,
    studyRecords: {},
    gkCards: {},
    gkNewSeen: {},
    gkSettings: { ...DEFAULT_GK_SETTINGS, reminderEnabled: false, reminderTime: '20:00' },
  });
  assert.equal(disabled.nextReminderAt, null);

  const enabled = deriveReminders({
    todayISO: TODAY,
    now: NOW,
    studyRecords: {},
    gkCards: {},
    gkNewSeen: {},
    gkSettings: { ...DEFAULT_GK_SETTINGS, reminderEnabled: true, reminderTime: '20:00' },
  });
  assert.ok(enabled.nextReminderAt);
  assert.equal(new Date(enabled.nextReminderAt!).getHours(), 20);
});

test('Railway-only mode hides English chapters, matching the Study Tracker', () => {
  const records = {
    'english|ch_1': record('2026-12-20'),
    'polity|ch_1': record('2026-12-20'),
  };
  const base = {
    todayISO: TODAY,
    now: NOW,
    studyRecords: records,
    gkCards: {},
    gkNewSeen: {},
    gkSettings: DEFAULT_GK_SETTINGS,
  };
  assert.equal(deriveReminders(base).studyOverdue, 2);
  assert.equal(deriveReminders({ ...base, activeExam: 'ssc_cgl' }).studyOverdue, 2);
  assert.equal(deriveReminders({ ...base, activeExam: 'rrb_ntpc_sm' }).studyOverdue, 1);
});

test('Railway-only mode excludes English GK cards from the due totals', () => {
  const cards = {
    ol_000001: { box: 1, dueAt: NOW - DAY, reps: 1, lapses: 0, lastSeenAt: 0, subjectId: 'english_grammar' },
    ol_000002: { box: 1, dueAt: NOW - DAY, reps: 1, lapses: 0, lastSeenAt: 0, subjectId: 'history' },
  };
  const base = {
    todayISO: TODAY,
    now: NOW,
    studyRecords: {},
    gkCards: cards,
    gkNewSeen: {},
    gkSettings: DEFAULT_GK_SETTINGS,
  };
  assert.equal(deriveReminders(base).gkDue, 2);
  assert.equal(deriveReminders({ ...base, activeExam: 'ssc_cgl' }).gkDue, 2);
  assert.equal(deriveReminders({ ...base, activeExam: 'rrb_ntpc_sm' }).gkDue, 1);
});

test('GK overdue is split from due cards using local midnight', () => {
  const dayStart = new Date(2026, 11, 23).getTime();
  const cards = {
    ol_000001: { box: 1, dueAt: dayStart - 1000, reps: 1, lapses: 0, lastSeenAt: 0, subjectId: 'history' },
    ol_000002: { box: 1, dueAt: dayStart + 1000, reps: 1, lapses: 0, lastSeenAt: 0, subjectId: 'history' },
    ol_000003: { box: 1, dueAt: NOW - 1000, reps: 1, lapses: 0, lastSeenAt: 0 },
  };
  const s = deriveReminders({
    todayISO: TODAY,
    now: NOW,
    studyRecords: {},
    gkCards: cards,
    gkNewSeen: {},
    gkSettings: DEFAULT_GK_SETTINGS,
  });
  assert.equal(s.gkDue, 3);
  assert.equal(s.gkOverdue, 1);
  const item = s.items.find(i => i.kind === 'gk-due');
  assert.equal(item?.urgency, 'overdue');
  assert.match(item?.detail ?? '', /1 overdue/);
});

test('actionable count is revisions plus due GK cards only', () => {
  const summary = {
    items: [],
    totalTasks: 0,
    studyDue: 2,
    studyOverdue: 1,
    gkDue: 3,
    gkOverdue: 1,
    gkNewLeft: 9,
    reminderEnabled: false,
    reminderTime: '20:00',
    nextReminderAt: null,
  };
  assert.equal(actionableCount(summary), 6);
  assert.equal(actionableCount({ ...summary, gkNewLeft: 0 }), 6, 'new-card allowance excluded');
});

test('Home badge and Reminder Centre always share the same count', () => {
  const input = {
    todayISO: TODAY,
    now: NOW,
    studyRecords: { 'polity|ch_1': record('2026-12-20'), 'polity|ch_2': record(TODAY) },
    gkCards: {
      ol_000001: { box: 1, dueAt: NOW - DAY, reps: 1, lapses: 0, lastSeenAt: 0, subjectId: 'history' },
    },
    gkNewSeen: {},
    gkSettings: DEFAULT_GK_SETTINGS,
  };
  const centre = deriveReminders(input);
  // The bell calls exactly actionableCount(deriveReminders(...)).
  assert.equal(actionableCount(centre), centre.studyOverdue + centre.studyDue + centre.gkDue);
  assert.equal(actionableCount(centre), 3);

  const empty = deriveReminders({ ...input, studyRecords: {}, gkCards: {} });
  assert.equal(actionableCount(empty), 0, 'zero pending even though 10 new cards are available');
  assert.equal(empty.gkNewLeft, 10);
  assert.equal(empty.items.length, 1);
});

test('the shared count honours Railway-only filtering', () => {
  const input = {
    todayISO: TODAY,
    now: NOW,
    studyRecords: { 'english|ch_1': record('2026-12-20'), 'polity|ch_1': record('2026-12-20') },
    gkCards: {
      ol_000001: { box: 1, dueAt: NOW - DAY, reps: 1, lapses: 0, lastSeenAt: 0, subjectId: 'english_grammar' },
      ol_000002: { box: 1, dueAt: NOW - DAY, reps: 1, lapses: 0, lastSeenAt: 0, subjectId: 'history' },
    } as Record<string, any>,
    gkNewSeen: {},
    gkSettings: DEFAULT_GK_SETTINGS,
  };
  const all = actionableCount(deriveReminders(input));
  const railway = actionableCount(deriveReminders({ ...input, activeExam: 'rrb_ntpc_sm' }));
  assert.equal(all, 4);
  assert.equal(railway, 2, 'English chapter revision and English GK card are hidden');
});

test('notification history keeps valid newest-first events and drops invalid ones', () => {
  const raw = [
    { id: 'a', at: 100, kind: 'scheduled', title: 'Daily reminder scheduled', detail: 'Every day at 20:00', route: '/study/reminders' },
    { id: 'a', at: 100, kind: 'scheduled', title: 'duplicate id' },
    { id: 'b', at: 300, kind: 'opened', title: 'Reminder opened', route: '/study/reminders' },
    { id: 'c', at: 200, kind: 'activity-completed', title: 'GK Recall batch completed' },
    { id: 'd', at: 400, kind: 'delivered', title: 'not a real kind' },
    { id: 'e', at: 0, kind: 'opened', title: 'no time' },
    { id: 'f', at: 500, kind: 'opened', title: 'bad route', route: 'https://evil.example' },
    'nope',
  ];
  const out = sanitizeNotificationHistory(raw);
  assert.deepEqual(out.map(e => e.id), ['f', 'b', 'c', 'a']);
  assert.equal(out.find(e => e.id === 'f')?.route, undefined);
  assert.equal(out.find(e => e.id === 'b')?.route, '/study/reminders');
  assert.equal(out.find(e => e.id === 'a')?.detail, 'Every day at 20:00');

  const many = Array.from({ length: MAX_NOTIFICATION_EVENTS + 10 }, (_, i) => ({
    id: `e${i}`,
    at: 1000 + i,
    kind: 'opened',
    title: 'Reminder opened',
  }));
  assert.equal(sanitizeNotificationHistory(many).length, MAX_NOTIFICATION_EVENTS);
});
