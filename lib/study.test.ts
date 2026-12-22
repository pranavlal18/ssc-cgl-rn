import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_STUDY_TARGET,
  PLAN_MAX_BUDGET_MINUTES,
  PLAN_MAX_ITEMS,
  PLAN_MIN_BUDGET_MINUTES,
  RRB_CHAPTER_IMPORTANCE,
  RRB_TOPIC_IMPORTANCE,
  SSC_CHAPTER_IMPORTANCE,
  SSC_TOPIC_IMPORTANCE,
  addDaysISO,
  appendStudyLog,
  daysBetweenISO,
  getDailyPlan,
  getDueItems,
  getImportance,
  getStudyCatalog,
  getStudyCoverage,
  getStudyStatus,
  getStudySuggestions,
  getSubjectCoverage,
  getTodayPlan,
  isValidStudyKey,
  loggedToday,
  markRevised,
  markStudied,
  removeItemFromDayLog,
  sanitizeStudyLog,
  sanitizeStudyPicks,
  sanitizeStudyRecords,
  sanitizeStudyTarget,
  undoStudyMark,
  type StudyCatalog,
  type StudyCatalogSource,
  type StudyLog,
  type StudyRecord,
} from './study.ts';
import { DAILY_MINUTES_MAX, DAILY_MINUTES_MIN } from './limits.ts';
import type { WeakChapter } from './stats.ts';

const fixture: StudyCatalogSource = {
  bankTopics: [
    { id: 'polity', name: 'Indian Polity', chapters: [{ id: 'ch_1', name: 'Constitution' }] },
    { id: 'english', name: 'English', chapters: [{ id: 'ch_1', name: 'Synonyms' }, { id: 'ch_17', name: 'Homonyms' }] },
    { id: 'books_authors', name: 'Books & Authors', chapters: [{ id: 'ch_1', name: 'Modern Authors' }] },
  ],
  aptSubjects: [
    { id: 'quant', name: 'Quantitative Aptitude', chapters: [{ id: '03_percentage', name: 'Percentage' }, { id: '04_profit_loss', name: 'Profit & Loss' }] },
    { id: 'reasoning', name: 'Reasoning', chapters: [{ id: 'R23_puzzles', name: 'Puzzles' }] },
  ],
};

test('catalogue has fixed subject order, routes, groups and exam filtering', () => {
  const ssc = getStudyCatalog(fixture, 'ssc_cgl');
  assert.deepEqual(ssc.subjects.map(s => s.id), ['gk', 'maths', 'reasoning', 'english']);
  assert.equal(ssc.chapters.length, 7);
  assert.deepEqual(ssc.subjects[0].groups.map(g => g.name), ['Indian Polity', 'Books & Authors']);
  assert.equal(ssc.subjects[1].groups.length, 1);
  assert.equal(ssc.subjects[1].groups[0].name, 'Quantitative Aptitude');
  assert.equal(ssc.byKey['polity|ch_1'].route, '/chapter/polity/ch_1');
  assert.equal(ssc.byKey['apt:quant|03_percentage'].route, '/study/aptitude/quant/03_percentage');
  assert.equal(ssc.byKey['english|ch_17'].subjectId, 'english');
  const rrb = getStudyCatalog(fixture, 'rrb_ntpc_sm');
  assert.deepEqual(rrb.subjects.map(s => s.id), ['gk', 'maths', 'reasoning']);
  assert.equal(rrb.chapters.length, 5);
  assert.equal(rrb.byKey['english|ch_17'], undefined);
  assert.equal(getStudyCatalog(fixture, 'both').chapters.length, 7);
});

test('getImportance is exam-aware and chapter overrides beat topic weights', () => {
  assert.equal(getImportance('polity|anything', 'ssc_cgl'), 3);
  assert.equal(getImportance('polity|anything', 'rrb_ntpc_sm'), 3);
  assert.equal(getImportance('computer|ch_1', 'rrb_ntpc_sm'), 3);
  assert.equal(getImportance('computer|ch_1', 'ssc_cgl'), 1);
  assert.equal(getImportance('books_authors|ch_1', 'ssc_cgl'), 2);
  assert.equal(getImportance('books_authors|ch_1', 'rrb_ntpc_sm'), 1);
  assert.equal(getImportance('apt:quant|03_percentage', 'ssc_cgl'), 2);
  assert.equal(getImportance('apt:quant|03_percentage', 'rrb_ntpc_sm'), 2);
  assert.equal(getImportance('apt:quant|04_profit_loss', 'ssc_cgl'), 2);
  assert.equal(getImportance('apt:quant|04_profit_loss', 'rrb_ntpc_sm'), 3);
  assert.equal(getImportance('apt:reasoning|R23_puzzles', 'ssc_cgl'), 2);
  assert.equal(getImportance('apt:reasoning|R23_puzzles', 'rrb_ntpc_sm'), 3);
  assert.equal(getImportance('english|ch_4', 'ssc_cgl'), 3);
  assert.equal(getImportance('english|ch_17', 'ssc_cgl'), 1);
  assert.equal(getImportance('english|ch_17', 'rrb_ntpc_sm'), 2);
  assert.equal(getImportance('computer|ch_1', 'both'), 3);
  // English is SSC-only content: `both` keeps its SSC weight, never the RRB fallback.
  assert.equal(getImportance('english|ch_17', 'both'), 1);
  assert.equal(getImportance('english|ch_4', 'both'), 3);
  assert.equal(getImportance('apt:quant|03_percentage', 'both'), 2);
  assert.equal(getImportance('unknown_topic|ch_1', 'both'), 2);
});

test('importance maps match the real content catalogue', () => {
  const dbPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'data', 'sscmock.db');
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const topicIds = new Set(db.prepare('SELECT id FROM bank_topics').all().map((r: any) => String(r.id)));
  const bankChapterKeys = new Set(db.prepare('SELECT topic_id, id FROM bank_chapters').all().map((r: any) => `${r.topic_id}|${r.id}`));
  const aptChapterKeys = new Set(db.prepare('SELECT subject_id, id FROM aptitude_chapters').all().map((r: any) => `apt:${r.subject_id}|${r.id}`));
  const realKeys = new Set([...bankChapterKeys, ...aptChapterKeys]);

  assert.equal(Object.keys(SSC_TOPIC_IMPORTANCE).length, 26);
  assert.equal(Object.keys(RRB_TOPIC_IMPORTANCE).length, 26);
  assert.equal(Object.keys(SSC_CHAPTER_IMPORTANCE).length, 65);
  assert.equal(Object.keys(RRB_CHAPTER_IMPORTANCE).length, 48);
  for (const topic of Object.keys(SSC_TOPIC_IMPORTANCE)) {
    assert.ok(topicIds.has(topic) && topic !== 'english', `bad SSC topic ${topic}`);
  }
  for (const topic of Object.keys(RRB_TOPIC_IMPORTANCE)) {
    assert.ok(topicIds.has(topic) && topic !== 'english', `bad RRB topic ${topic}`);
  }
  const checkChapterMap = (map: Record<string, number>, exam: 'ssc' | 'rrb') => {
    for (const [key, weight] of Object.entries(map)) {
      assert.ok(realKeys.has(key), `${exam} bad chapter key ${key}`);
      assert.ok(weight === 1 || weight === 2 || weight === 3);
      if (exam === 'rrb') assert.ok(!key.startsWith('english|'));
    }
  };
  checkChapterMap(SSC_CHAPTER_IMPORTANCE, 'ssc');
  checkChapterMap(RRB_CHAPTER_IMPORTANCE, 'rrb');

  const bankTopics = db.prepare('SELECT id, name FROM bank_topics ORDER BY idx').all().map((t: any) => ({
    id: String(t.id),
    name: String(t.name),
    chapters: db.prepare('SELECT id, name FROM bank_chapters WHERE topic_id = ? ORDER BY idx').all(t.id)
      .map((c: any) => ({ id: String(c.id), name: String(c.name) })),
  }));
  const aptSubjects = db.prepare('SELECT id, name FROM aptitude_subjects ORDER BY idx').all().map((s: any) => ({
    id: String(s.id),
    name: String(s.name),
    chapters: db.prepare('SELECT id, name FROM aptitude_chapters WHERE subject_id = ? ORDER BY idx').all(s.id)
      .map((c: any) => ({ id: String(c.id), name: String(c.name) })),
  }));
  const ssc = getStudyCatalog({ bankTopics, aptSubjects }, 'ssc_cgl');
  const rrb = getStudyCatalog({ bankTopics, aptSubjects }, 'rrb_ntpc_sm');
  assert.equal(ssc.chapters.length, 487);
  assert.equal(rrb.chapters.length, 470);
  for (const ch of ssc.chapters) assert.ok([1, 2, 3].includes(getImportance(ch.key, 'ssc_cgl')));
  for (const ch of rrb.chapters) assert.ok([1, 2, 3].includes(getImportance(ch.key, 'rrb_ntpc_sm')));
  for (const ch of ssc.chapters) assert.ok([1, 2, 3].includes(getImportance(ch.key, 'both')));
});

test('markStudied / markRevised follow 1,3,7,14,30,60 gaps from the given date', () => {
  const r0 = markStudied('2026-12-21');
  assert.deepEqual(r0, { studiedOn: '2026-12-21', lastOn: '2026-12-21', revisions: 0, nextReviewOn: '2026-12-22' });
  let r = r0;
  const gaps = [3, 7, 14, 30, 60, 60];
  for (let i = 0; i < gaps.length; i++) {
    r = markRevised(r, '2026-12-21');
    assert.equal(r.revisions, i + 1);
    assert.equal(r.studiedOn, '2026-12-21');
    assert.equal(r.lastOn, '2026-12-21');
    assert.equal(r.nextReviewOn, addDaysISO('2026-12-21', gaps[i]));
  }
  assert.equal(addDaysISO('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysISO('2026-12-31', 60), '2027-03-01');
  assert.equal(addDaysISO('2024-02-28', 1), '2024-02-29');
  assert.equal(addDaysISO('2024-03-01', -1), '2024-02-29');
  assert.equal(daysBetweenISO('2026-12-21', '2027-01-02'), 12);
  assert.equal(daysBetweenISO('2027-01-02', '2026-12-21'), -12);
});

test('getStudyStatus covers new, studied, due, overdue, revising and strong labels', () => {
  assert.deepEqual(getStudyStatus(undefined, '2026-12-21'), { state: 'new', label: 'Not studied', dueText: '' });
  const studied = markStudied('2026-12-21');
  assert.deepEqual(getStudyStatus(studied, '2026-12-21'), {
    state: 'studied', label: 'Studied · revise in 1 day', dueText: '',
  });
  const dueToday = getStudyStatus(studied, '2026-12-22');
  assert.equal(dueToday.state, 'due');
  assert.equal(dueToday.label, 'Due for revision');
  assert.equal(dueToday.dueText, 'Due today');
  assert.equal(getStudyStatus(studied, '2026-12-24').dueText, '2 days overdue');
  const r2 = markRevised(markRevised(studied, '2026-12-22'), '2026-12-25');
  assert.equal(r2.revisions, 2);
  assert.deepEqual(getStudyStatus(r2, '2026-12-25'), {
    state: 'revising', label: 'Revised 2× · in 7 days', dueText: '',
  });
  let strong = r2;
  for (let i = 0; i < 2; i++) strong = markRevised(strong, '2026-12-26');
  assert.equal(strong.revisions, 4);
  assert.deepEqual(getStudyStatus(strong, '2026-12-26'), {
    state: 'strong', label: 'Strong · revised 4×', dueText: '',
  });
  assert.equal(getStudyStatus(strong, addDaysISO('2026-12-26', 30)).state, 'due');
});

test('getSubjectCoverage counts distinct studied and revised chapters', () => {
  const cat = getStudyCatalog(fixture, 'ssc_cgl');
  const day = '2026-12-21';
  const records = {
    'polity|ch_1': markStudied(day),
    'apt:quant|03_percentage': markRevised(markStudied(day), day),
    'english|ch_1': markStudied(day),
  };
  const cov = getSubjectCoverage(cat, records);
  assert.deepEqual(cov.map(c => [c.subjectId, c.total, c.studied, c.revised]), [
    ['gk', 2, 1, 0],
    ['maths', 2, 1, 1],
    ['reasoning', 1, 0, 0],
    ['english', 2, 1, 0],
  ]);
});

test('day log helpers: loggedToday, append/prune to 90 days, remove today for one key', () => {
  const D = '2026-12-21';
  let log: StudyLog = {};
  assert.equal(loggedToday(log, D, 'polity|ch_1'), false);
  log = appendStudyLog(log, D, { key: 'polity|ch_1', kind: 'study', at: 1000 });
  assert.equal(loggedToday(log, D, 'polity|ch_1'), true);
  assert.equal(loggedToday(log, D, 'polity|ch_2'), false);
  assert.equal(loggedToday(log, '2026-12-22', 'polity|ch_1'), false);
  log = appendStudyLog(log, '2026-12-22', { key: 'polity|ch_1', kind: 'revise', at: 2000 });
  log = appendStudyLog(log, '2026-12-22', { key: 'polity|ch_2', kind: 'study', at: 2001 });
  log = appendStudyLog(log, '2026-12-22', { key: 'polity|ch_1', kind: 'study', at: 2002 });
  assert.equal(log[D].length, 1);
  assert.equal(log['2026-12-22'].length, 3);
  log = removeItemFromDayLog(log, '2026-12-22', 'polity|ch_1');
  assert.deepEqual(log['2026-12-22'].map(e => e.key), ['polity|ch_2']);
  log = removeItemFromDayLog(log, '2026-12-22', 'polity|ch_2');
  assert.equal(log['2026-12-22'], undefined);
  assert.equal(log[D].length, 1);
  let big: StudyLog = {};
  for (let i = 0; i < 91; i++) {
    big = appendStudyLog(big, addDaysISO('2026-01-01', i), { key: 'polity|ch_1', kind: 'study', at: 1 });
  }
  assert.equal(Object.keys(big).length, 90);
  assert.equal(big['2026-01-01'], undefined);
  assert.ok(big[addDaysISO('2026-01-01', 90)]);
});

test('sanitizers drop malformed data, clamp revisions, cap log days and entries', () => {
  const D = '2026-12-21';
  const clean = sanitizeStudyRecords({
    'polity|ch_1': { studiedOn: D, lastOn: D, revisions: 0, nextReviewOn: '2026-12-22' },
    bad: { studiedOn: D, lastOn: D, revisions: 0, nextReviewOn: '2026-12-22' },
    'apt:quant|03_percentage': { studiedOn: D, lastOn: 'nope', revisions: 2, nextReviewOn: '2026-12-24' },
    'chemistry|ch_1': { studiedOn: D, lastOn: D, revisions: 250, nextReviewOn: '2026-12-22' },
    'english|ch_1': { studiedOn: '2026-02-30', lastOn: D, revisions: 1, nextReviewOn: '2026-12-22' },
    'history|ch_1': { studiedOn: D, lastOn: D, revisions: -3.7, nextReviewOn: '2026-12-22' },
  });
  assert.deepEqual(Object.keys(clean).sort(), ['chemistry|ch_1', 'history|ch_1', 'polity|ch_1']);
  assert.equal(clean['chemistry|ch_1'].revisions, 100);
  assert.equal(clean['history|ch_1'].revisions, 0);

  assert.deepEqual(isValidStudyKey('apt:quant|03_percentage'), true);
  assert.deepEqual(isValidStudyKey('apt:quant'), false);
  assert.deepEqual(isValidStudyKey('polity|'), false);
  assert.deepEqual(isValidStudyKey('x'.repeat(181) + '|y'), false);

  const dayEntries = Array.from({ length: 205 }, (_, i) => ({ key: 'polity|ch_1', kind: 'study', at: i + 1 }));
  const rawLog: Record<string, unknown> = {
    'not-a-date': [],
    [D]: [
      { key: 'polity|ch_1', kind: 'revise', at: 5 },
      { key: 'bad', kind: 'study', at: 5 },
      { key: 'polity|ch_1', kind: 'nope', at: 5 },
      { key: 'polity|ch_1', kind: 'study', at: 0 },
      ...dayEntries,
    ],
  };
  const cleanLog = sanitizeStudyLog(rawLog);
  assert.deepEqual(Object.keys(cleanLog), [D]);
  assert.equal(cleanLog[D].length, 200);
  assert.deepEqual(cleanLog[D][0], { key: 'polity|ch_1', kind: 'revise', at: 5 });
  const ninety: Record<string, unknown> = {};
  for (let i = 0; i < 95; i++) ninety[addDaysISO('2026-01-01', i)] = [{ key: 'polity|ch_1', kind: 'study', at: 1 }];
  const pruned = sanitizeStudyLog(ninety);
  assert.equal(Object.keys(pruned).length, 90);
  assert.equal(pruned['2026-01-01'], undefined);
  assert.ok(pruned[addDaysISO('2026-01-01', 94)]);

  // The record cap stays above the full catalogue size (currently ~1,000 chapters).
  const many: Record<string, unknown> = {};
  for (let i = 0; i < 1500; i++) {
    many[`topic|ch_${i}`] = { studiedOn: D, lastOn: D, revisions: 0, nextReviewOn: '2026-12-22' };
  }
  assert.equal(Object.keys(sanitizeStudyRecords(many)).length, 1500);
});

// ---------------------------------------------------------------------------
// Due list + suggestions
// ---------------------------------------------------------------------------

const sugFixture: StudyCatalogSource = {
  bankTopics: [
    { id: 'polity', name: 'Polity', chapters: [{ id: 'p1', name: 'Polity P1' }, { id: 'p2', name: 'Polity P2' }] },
    { id: 'history', name: 'History', chapters: [{ id: 'h1', name: 'History H1' }] },
    { id: 'books_authors', name: 'Books', chapters: [{ id: 'b1', name: 'Books B1' }] },
    { id: 'abbreviations', name: 'Abbrev', chapters: [{ id: 'a1', name: 'Abbrev A1' }] },
    { id: 'english', name: 'English', chapters: [{ id: 'ch_4', name: 'Vocab Blanks' }] },
  ],
  aptSubjects: [
    { id: 'quant', name: 'Quantitative Aptitude', chapters: [
      { id: '03_percentage', name: 'Percentage' }, { id: '04_profit_loss', name: 'Profit & Loss' },
      { id: '07_ratio_proportion_partnership', name: 'Ratio' }, { id: '16_mensuration_2d', name: 'Mensuration 2D' },
      { id: '08_mixture_alligation', name: 'Mixture' },
    ] },
    { id: 'reasoning', name: 'Reasoning', chapters: [
      { id: 'R04_analogy', name: 'Analogy' }, { id: 'R07_direction_distance', name: 'Direction' },
    ] },
  ],
};
const sugCat = getStudyCatalog(sugFixture, 'ssc_cgl');
const D = '2026-12-21';

function rec(studiedOn: string, lastOn: string, revisions: number, nextReviewOn: string): StudyRecord {
  return { studiedOn, lastOn, revisions, nextReviewOn };
}

function weakOf(key: string, accuracy: number | null, mistakeCount = 0): WeakChapter {
  const isApt = key.startsWith('apt:');
  const [topicId, chapterId] = isApt ? key.slice(4).split('|') : key.split('|');
  return {
    key,
    kind: isApt ? 'aptitude' : 'bank',
    topicId: topicId ?? '',
    chapterId: chapterId ?? '',
    topicName: '',
    chapterName: '',
    attempts: 1,
    correct: 0,
    wrong: 0,
    accuracy,
    mistakeCount,
    totalQuestions: 10,
    coverage: 0,
    lastAttempt: null,
    score: 1,
    reasons: [],
    route: '',
  };
}

test('getDueItems sorts by importance then most overdue and ignores non-due', () => {
  const records = {
    'polity|p1': rec('2026-12-01', '2026-12-01', 1, '2026-12-16'),      // High, 5 days overdue
    'apt:quant|07_ratio_proportion_partnership': rec('2026-12-01', '2026-12-01', 1, '2026-12-20'), // High, 1 day
    'books_authors|b1': rec('2026-12-01', '2026-12-01', 1, '2026-12-11'), // Medium, 10 days overdue
    'abbreviations|a1': rec('2026-12-01', '2026-12-01', 1, D),            // Normal, today
    'polity|p2': rec('2026-12-01', '2026-12-01', 0, '2026-12-22'),        // not due
    'unknown_topic|ch_1': rec('2026-12-01', '2026-12-01', 1, '2026-12-10'), // not in catalogue
  };
  const due = getDueItems(sugCat, records, D);
  assert.deepEqual(due.map(d => d.key), [
    'polity|p1', 'apt:quant|07_ratio_proportion_partnership', 'books_authors|b1', 'abbreviations|a1',
  ]);
  assert.equal(due[0].daysOverdue, 5);
  assert.equal(due[3].daysOverdue, 0);
});

test('suggestions fill due at most twice, then weak, then new; exclude logged today; no duplicates', () => {
  const records = {
    'polity|p1': rec('2026-12-01', '2026-12-01', 1, '2026-12-16'),
    'polity|p2': rec('2026-12-01', '2026-12-01', 1, '2026-12-18'),
    'history|h1': rec('2026-12-01', '2026-12-01', 1, '2026-12-19'),
    'books_authors|b1': rec('2026-12-01', '2026-12-01', 1, '2026-12-20'),
  };
  const log: StudyLog = { [D]: [{ key: 'polity|p2', kind: 'revise', at: 10 }] };
  const weak = [weakOf('apt:quant|03_percentage', 45, 1), weakOf('not|in_catalogue', 10)];
  const out = getStudySuggestions({ todayISO: D, records, log, catalog: sugCat, weakChapters: weak, roll: 0 }, 3);
  assert.deepEqual(out.map(s => s.kind), ['due', 'due', 'weak']);
  assert.equal(out[0].key, 'polity|p1');
  assert.equal(out.some(s => s.key === 'polity|p2'), false);
  assert.equal(out[2].key, 'apt:quant|03_percentage');
  assert.equal(out[2].action, 'study');
  assert.equal(out[2].reasonLabel, 'Weak area · 45% accuracy');
  assert.equal(new Set(out.map(s => s.key)).size, 3);
  assert.equal(out[0].reasonLabel, 'Due for revision · 5 days overdue');
  assert.equal(out[0].action, 'revise');
  const weakNoAcc = getStudySuggestions({
    todayISO: D, records: {}, log: {}, catalog: sugCat,
    weakChapters: [weakOf('apt:quant|03_percentage', null, 2)], roll: 0,
  }, 3);
  assert.equal(weakNoAcc[0].kind, 'weak');
  assert.equal(weakNoAcc[0].reasonLabel, 'Weak area · 2 mistakes saved');
  assert.equal(weakNoAcc[0].status, 'Not studied');
});

test('new pool is balanced across subjects within the top importance tier', () => {
  const out = getStudySuggestions({
    todayISO: D, records: {}, log: {}, catalog: sugCat, weakChapters: [], roll: 0,
  }, 3);
  assert.deepEqual(out.map(s => s.subjectId), ['gk', 'maths', 'reasoning']);
  assert.ok(out.every(s => s.importance === 3 && s.kind === 'new' && s.reasonLabel === 'Not studied yet'));
});

test('roll rotates inside the top importance tier and never promotes lower tiers early', () => {
  const input = { todayISO: D, records: {}, log: {}, catalog: sugCat, weakChapters: [], roll: 0 };
  const r0 = getStudySuggestions(input, 3);
  const r1 = getStudySuggestions({ ...input, roll: 1 }, 3);
  assert.ok(r0.every(s => s.importance === 3));
  assert.ok(r1.every(s => s.importance === 3));
  assert.notDeepEqual(r0.map(s => s.key), r1.map(s => s.key));
  assert.deepEqual(r0, getStudySuggestions(input, 3));
  // Only one High new item: every roll keeps it in slot 1 while lower tiers fill the rest.
  const oneHigh = getStudyCatalog({
    bankTopics: [{ id: 'polity', name: 'Polity', chapters: [{ id: 'p1', name: 'P1' }] },
      { id: 'abbreviations', name: 'Abbrev', chapters: [{ id: 'a1', name: 'A1' }, { id: 'a2', name: 'A2' }] },
      { id: 'books_authors', name: 'Books', chapters: [{ id: 'b1', name: 'B1' }, { id: 'b2', name: 'B2' }] }],
    aptSubjects: [],
  }, 'ssc_cgl');
  for (let roll = 0; roll < 6; roll++) {
    const out = getStudySuggestions({ todayISO: D, records: {}, log: {}, catalog: oneHigh, weakChapters: [], roll }, 3);
    assert.equal(out[0].key, 'polity|p1');
    assert.equal(out.length, 3);
  }
});

test('fallback suggests oldest high-importance studied item; all caught up returns empty', () => {
  const smallCat: StudyCatalog = getStudyCatalog({
    bankTopics: [
      { id: 'polity', name: 'Polity', chapters: [{ id: 'p1', name: 'Polity P1' }] },
      { id: 'books_authors', name: 'Books', chapters: [{ id: 'b1', name: 'Books B1' }] },
    ],
    aptSubjects: [],
  }, 'ssc_cgl');
  const records = {
    'polity|p1': rec('2026-12-01', '2026-12-18', 1, '2026-12-25'),
    'books_authors|b1': rec('2026-12-01', '2026-12-10', 1, '2026-12-25'),
  };
  const out = getStudySuggestions({ todayISO: D, records, log: {}, catalog: smallCat, weakChapters: [], roll: 0 }, 3);
  assert.equal(out[0].kind, 'fallback');
  assert.equal(out[0].key, 'polity|p1');
  assert.equal(out[0].reasonLabel, 'Last revised 3 days ago');
  assert.equal(out[0].action, 'revise');
  const allLogged: StudyLog = { [D]: Object.keys(records).map((key, i) => ({ key, kind: 'revise', at: i + 1 })) };
  const none = getStudySuggestions({ todayISO: D, records, log: allLogged, catalog: smallCat, weakChapters: [], roll: 0 }, 3);
  assert.deepEqual(none, []);
});

// ---------------------------------------------------------------------------
// Coverage, balanced daily plan, undo
// ---------------------------------------------------------------------------

test('getStudyCoverage splits overall counts by priority tier and subject', () => {
  const cat = getStudyCatalog(fixture, 'ssc_cgl');
  const records = {
    'polity|ch_1': markStudied('2026-12-21'),                                        // High (topic polity=3)
    'apt:quant|03_percentage': markRevised(markStudied('2026-12-21'), '2026-12-21'), // Medium
    'english|ch_17': markStudied('2026-12-21'),                                      // Normal
    'not_in_catalogue|ch_1': markStudied('2026-12-21'),                              // ignored
  };
  const cov = getStudyCoverage(cat, records);
  assert.deepEqual(cov.overall, { total: 7, studied: 3, revised: 1 });
  assert.deepEqual(cov.byPriority.map(p => p.importance), [3, 2, 1]);
  assert.equal(cov.byPriority[0].studied, 1);
  assert.equal(cov.byPriority[1].revised, 1);
  assert.equal(cov.byPriority.reduce((n, p) => n + p.total, 0), 7);
  for (const p of cov.byPriority) assert.ok(p.studied <= p.total && p.revised <= p.studied);
  assert.deepEqual(cov.bySubject.map(s => s.subjectId), ['gk', 'maths', 'reasoning', 'english']);
  const rrb = getStudyCoverage(getStudyCatalog(fixture, 'rrb_ntpc_sm'), records);
  assert.equal(rrb.bySubject.length, 3);
  assert.equal(rrb.overall.studied, 2);
  assert.equal(getStudyCoverage(cat, {}).overall.studied, 0);
});

test('getDailyPlan balances due revisions, weak, and new items without starvation', () => {
  const records = {
    'polity|p1': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'), // due, High, 10m
    'polity|p2': rec('2026-12-01', '2026-12-01', 1, '2026-12-16'), // due, High, 10m
    'history|h1': rec('2026-12-01', '2026-12-01', 1, '2026-12-17'), // due, High, 10m
    'books_authors|b1': rec('2026-12-01', '2026-12-01', 1, '2026-12-18'), // due, Medium, 10m
  };
  const weak = [weakOf('apt:quant|03_percentage', 45, 1)]; // weak unstudied, 15m
  const base = { todayISO: D, records, log: {}, catalog: sugCat, weakChapters: weak, roll: 0 };

  // 45m budget: due capped -> 2 due (20m) + 1 weak (15m) = 35m, 2 due deferred
  const plan45 = getDailyPlan(base, 45);
  assert.deepEqual(plan45.items.map(i => i.suggestion.key), ['polity|p1', 'polity|p2', 'apt:quant|03_percentage']);
  assert.equal(plan45.plannedMinutes, 35);
  assert.equal(plan45.deferredDueCount, 2);

  // 45m with no weak chapters still reserves room for a 20m new chapter
  const planNoWeak = getDailyPlan({ ...base, weakChapters: [] }, 45);
  assert.equal(planNoWeak.items.filter(i => i.suggestion.kind === 'due').length, 2);
  assert.equal(planNoWeak.items.some(i => i.suggestion.kind === 'new'), true);
  assert.equal(planNoWeak.deferredDueCount, 2);

  // Short budgets (<45m): no cap; minimum 1 item even when budget < first estimate
  assert.equal(getDailyPlan(base, 25).items.length, 2);
  assert.equal(getDailyPlan(base, 10).items.length, 1);
  assert.equal(getDailyPlan({ ...base, records: {}, weakChapters: [] }, 10).items.length, 1);

  // Large budget expands up to PLAN_MAX_ITEMS and deduplicates weak/new overlap
  const planMax = getDailyPlan(base, 720);
  assert.ok(planMax.items.length > plan45.items.length);
  assert.ok(planMax.items.length <= PLAN_MAX_ITEMS);
  const keys = planMax.items.map(i => i.suggestion.key);
  assert.equal(new Set(keys).size, keys.length);

  // Logged-today items excluded
  const log = { [D]: [{ key: 'polity|p1', kind: 'revise' as const, at: 1 }] };
  assert.equal(getDailyPlan({ ...base, log }, 45).items.some(i => i.suggestion.key === 'polity|p1'), false);

  // Empty catalogue returns empty result
  const empty = getStudyCatalog({ bankTopics: [], aptSubjects: [] }, 'ssc_cgl');
  assert.deepEqual(
    getDailyPlan({ ...base, records: {}, weakChapters: [], catalog: empty }, 45),
    { items: [], plannedMinutes: 0, deferredDueCount: 0 }
  );
});

test('undoStudyMark reverts newly studied and revised marks cleanly', () => {
  const d = '2026-12-21';
  // Undo a brand-new study mark (prevRecord: null -> record deleted)
  const r1 = { 'polity|p1': markStudied(d) };
  const l1 = { [d]: [{ key: 'polity|p1', kind: 'study' as const, at: 1, prevRecord: null }] };
  const u1 = undoStudyMark(r1, l1, d, 'polity|p1');
  assert.equal(u1.undone, true);
  assert.equal(u1.records['polity|p1'], undefined);
  assert.equal(loggedToday(u1.log, d, 'polity|p1'), false);

  // Undo a revision (restores exact prior StudyRecord)
  const prev = markStudied('2026-12-10');
  const r2 = { 'polity|p1': markRevised(prev, d) };
  const l2 = { [d]: [{ key: 'polity|p1', kind: 'revise' as const, at: 2, prevRecord: prev }] };
  const u2 = undoStudyMark(r2, l2, d, 'polity|p1');
  assert.equal(u2.undone, true);
  assert.deepEqual(u2.records['polity|p1'], prev);
  assert.equal(loggedToday(u2.log, d, 'polity|p1'), false);

  // Legacy log entry without prevRecord still rolls back safely
  const r3 = { 'polity|p1': markStudied(d) };
  const l3 = { [d]: [{ key: 'polity|p1', kind: 'study' as const, at: 3 }] };
  const u3 = undoStudyMark(r3, l3, d, 'polity|p1');
  assert.equal(u3.undone, true);
  assert.equal(u3.records['polity|p1'], undefined);

  // No-op when not logged today
  const u4 = undoStudyMark(r1, {}, d, 'polity|p1');
  assert.equal(u4.undone, false);
});

test('sanitizeStudyLog keeps validated prevRecord only on the newest day', () => {
  const d = '2026-12-21';
  const kept = sanitizeStudyLog({ [d]: [{ key: 'polity|p1', kind: 'study', at: 5, prevRecord: markStudied('2026-12-01') }] });
  assert.deepEqual(kept[d][0].prevRecord, markStudied('2026-12-01'));
  const dropped = sanitizeStudyLog({ [d]: [{ key: 'polity|p1', kind: 'study', at: 5, prevRecord: { studiedOn: 'nope' } }] });
  assert.equal(dropped[d][0].prevRecord, undefined);
  const twoDays = sanitizeStudyLog({
    '2026-12-20': [{ key: 'polity|p1', kind: 'study', at: 5, prevRecord: null }],
    [d]: [{ key: 'polity|p1', kind: 'revise', at: 6, prevRecord: null }],
  });
  assert.equal(twoDays['2026-12-20'][0].prevRecord, undefined);
  assert.equal(twoDays[d][0].prevRecord, null);
});

test('plan budget bounds mirror the daily-minutes limits', () => {
  assert.equal(PLAN_MIN_BUDGET_MINUTES, DAILY_MINUTES_MIN);
  assert.equal(PLAN_MAX_BUDGET_MINUTES, DAILY_MINUTES_MAX);
});

test('plan blocks grow with the budget instead of piling up topics', () => {
  const records = {
    'polity|p1': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
    'polity|p2': rec('2026-12-01', '2026-12-01', 1, '2026-12-16'),
  };
  const base = { todayISO: D, records, log: {}, catalog: sugCat, weakChapters: [], roll: 0 };
  assert.equal(getDailyPlan(base, 45).items[0].estMinutes, 10);
  const plan8h = getDailyPlan(base, 480);
  assert.ok(plan8h.items.length <= PLAN_MAX_ITEMS);
  assert.equal(plan8h.items.find(i => i.suggestion.kind === 'due')?.estMinutes, 20); // x2 at 8h
  const plan12h = getDailyPlan(base, 720);
  assert.equal(plan12h.items.find(i => i.suggestion.kind === 'due')?.estMinutes, 30); // x3 at 12h
  assert.ok(plan8h.plannedMinutes > getDailyPlan(base, 45).plannedMinutes);
});

test('sanitizeStudyPicks keeps valid unique keys on recent days', () => {
  const clean = sanitizeStudyPicks({
    'not-a-date': ['polity|ch_1'],
    '2026-12-20': ['polity|ch_1', 'polity|ch_1', 'bad', 5],
    '2026-12-21': ['apt:quant|03_percentage'],
  });
  assert.deepEqual(Object.keys(clean), ['2026-12-20', '2026-12-21']);
  assert.deepEqual(clean['2026-12-20'], ['polity|ch_1']);
  assert.deepEqual(sanitizeStudyPicks(null), {});
});

// ---------------------------------------------------------------------------
// Daily target + composed plan (picks inside the plan)
// ---------------------------------------------------------------------------

test('sanitizeStudyTarget defaults to 5 and clamps to 1..12', () => {
  assert.equal(DEFAULT_STUDY_TARGET, 5);
  assert.equal(sanitizeStudyTarget(undefined), 5);
  assert.equal(sanitizeStudyTarget('x'), 5);
  assert.equal(sanitizeStudyTarget(NaN), 5);
  assert.equal(sanitizeStudyTarget(3), 3);
  assert.equal(sanitizeStudyTarget(5), 5);
  assert.equal(sanitizeStudyTarget(8), 8);
  assert.equal(sanitizeStudyTarget(1), 1);
  assert.equal(sanitizeStudyTarget(12), 12);
  assert.equal(sanitizeStudyTarget(0), 1);
  assert.equal(sanitizeStudyTarget(99), 12);
  assert.equal(sanitizeStudyTarget(7.9), 7);
});

test('getTodayPlan puts manual picks first in order, deduped, and fills remaining slots', () => {
  const base = { todayISO: D, records: {}, log: {}, catalog: sugCat, weakChapters: [], roll: 0 };
  const picks = ['apt:quant|03_percentage', 'polity|p1', 'apt:quant|03_percentage'];
  const plan = getTodayPlan(base, 240, 5, picks);
  assert.deepEqual(plan.items.slice(0, 2).map(i => i.key), ['apt:quant|03_percentage', 'polity|p1']);
  assert.equal(plan.items.filter(i => i.key === 'apt:quant|03_percentage').length, 1);
  assert.equal(plan.pickedCount, 2);
  assert.equal(plan.recommendedCount, 3);
  assert.equal(plan.items.length, 5);
  assert.ok(plan.items.slice(2).every(i => i.source === 'recommended'));
  const keys = plan.items.map(i => i.key);
  assert.equal(new Set(keys).size, keys.length);
});

test('picks above the target are all kept and no automatic chapters are added', () => {
  const base = { todayISO: D, records: {}, log: {}, catalog: sugCat, weakChapters: [], roll: 0 };
  const picks = ['polity|p1', 'polity|p2', 'history|h1', 'books_authors|b1', 'abbreviations|a1', 'english|ch_4'];
  const plan = getTodayPlan(base, 240, 3, picks);
  assert.equal(plan.pickedCount, 6);
  assert.equal(plan.recommendedCount, 0);
  assert.deepEqual(plan.items.map(i => i.key), picks);
});

test('removing a pick frees a slot but never touches study records', () => {
  const base = { todayISO: D, records: {}, log: {}, catalog: sugCat, weakChapters: [], roll: 0 };
  const five = ['polity|p1', 'polity|p2', 'history|h1', 'books_authors|b1', 'abbreviations|a1'];
  assert.equal(getTodayPlan(base, 240, 5, five).recommendedCount, 0);
  assert.equal(getTodayPlan(base, 240, 5, five.slice(0, 4)).recommendedCount, 1);

  const records = { 'polity|p1': markStudied(D) };
  const before = JSON.stringify(records);
  getTodayPlan({ ...base, records }, 240, 5, ['polity|p1']);
  assert.equal(JSON.stringify(records), before);
});

test('old saved picks stay compatible and are never truncated by the target', () => {
  const saved = sanitizeStudyPicks({
    [D]: Array.from({ length: 15 }, (_, i) => `polity|ch_${i + 1}`),
  });
  assert.equal(saved[D].length, 15);
});

test('chapters completed today consume target slots instead of triggering replacements', () => {
  const records = {
    'polity|p1': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
    'polity|p2': rec('2026-12-01', '2026-12-01', 1, '2026-12-16'),
  };
  const log = {
    [D]: [
      { key: 'polity|p1', kind: 'revise' as const, at: 1 },
      { key: 'polity|p2', kind: 'revise' as const, at: 2 },
    ],
  };
  const base = { todayISO: D, records, log, catalog: sugCat, weakChapters: [], roll: 0 };
  const plan = getTodayPlan(base, 240, 5, []);
  assert.equal(plan.completedToday, 2);
  assert.equal(plan.recommendedCount, 3);
  assert.ok(plan.items.every(i => !['polity|p1', 'polity|p2'].includes(i.key)));

  // Undo removes the log entry, so the slots come back.
  const undone = undoStudyMark(records, log, D, 'polity|p1');
  const after = getTodayPlan({ ...base, records: undone.records, log: undone.log }, 240, 5, []);
  assert.equal(after.completedToday, 1);
  assert.equal(after.recommendedCount, 4);
});

test('manual picks survive an over-budget day and suppress automatic chapters', () => {
  const base = { todayISO: D, records: {}, log: {}, catalog: sugCat, weakChapters: [], roll: 0 };
  const picks = ['polity|p1', 'polity|p2', 'history|h1', 'books_authors|b1', 'abbreviations|a1'];
  const plan = getTodayPlan(base, 10, 5, picks);
  assert.equal(plan.overBudget, true);
  assert.equal(plan.pickedCount, 5);
  assert.equal(plan.recommendedCount, 0);
  assert.deepEqual(plan.items.map(i => i.key), picks);
});

test('changing target or budget recalculates recommendations but keeps picks', () => {
  const base = { todayISO: D, records: {}, log: {}, catalog: sugCat, weakChapters: [], roll: 0 };
  const picks = ['polity|p1', 'polity|p2'];
  const t3 = getTodayPlan(base, 240, 3, picks);
  const t8 = getTodayPlan(base, 240, 8, picks);
  assert.equal(t3.recommendedCount, 1);
  assert.equal(t8.recommendedCount, 6);
  assert.deepEqual(t3.items.slice(0, 2).map(i => i.key), picks);
  assert.deepEqual(t8.items.slice(0, 2).map(i => i.key), picks);

  const shortBudget = getTodayPlan(base, 60, 8, picks);
  assert.equal(shortBudget.pickedCount, 2);
  assert.ok(shortBudget.recommendedCount < t8.recommendedCount);
  assert.equal(getTodayPlan(base, 60, 8, []).items.length, 3);
});

test('overdue revision backlog is capped per day and the rest stay deferred', () => {
  const records = {
    'polity|p1': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
    'polity|p2': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
    'history|h1': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
    'books_authors|b1': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
    'abbreviations|a1': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
    'apt:quant|03_percentage': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
    'apt:quant|04_profit_loss': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
    'apt:reasoning|R04_analogy': rec('2026-12-01', '2026-12-01', 1, '2026-12-15'),
  };
  const plan = getTodayPlan(
    { todayISO: D, records, log: {}, catalog: sugCat, weakChapters: [], roll: 0 },
    720,
    12,
    []
  );
  const dueShown = plan.items.filter(i => i.label === 'Due revision').length;
  assert.equal(dueShown, 4);
  assert.ok(plan.deferredDueCount > 0);
});
