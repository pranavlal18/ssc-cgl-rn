import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveReminders } from './reminders.ts';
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
