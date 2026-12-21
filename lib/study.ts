// Study Tracker core — pure data, exam-aware importance, calendar scheduling,
// day log, sanitizers, due list and the "what should I study?" suggestion engine.
//
// This module must stay free of runtime imports: Node's test runner executes
// `lib/study.test.ts` directly with native TypeScript type stripping.

import type { ActiveExamMode, WeakChapter } from './stats';

export type Importance = 1 | 2 | 3;

export const STUDY_REVIEW_DAYS = [1, 3, 7, 14, 30, 60] as const;

// ---------------------------------------------------------------------------
// Exam-aware importance (Appendix A of the design spec)
// ---------------------------------------------------------------------------

/** GK topic weights for SSC CGL (topic key → 3 High / 2 Medium / 1 Normal). */
export const SSC_TOPIC_IMPORTANCE: Record<string, Importance> = {
  history: 3,
  polity: 3,
  geography: 3,
  economics: 3,
  physics: 2,
  chemistry: 2,
  biology: 2,
  sports: 3,
  abbreviations: 1,
  arts: 3,
  technology: 2,
  computer: 1,
  environment: 2,
  inventions: 1,
  famous_people: 2,
  awards: 2,
  world_org: 2,
  books_authors: 2,
  famous_places: 2,
  days_years: 1,
  govt_schemes: 2,
  constitution_special: 3,
  national_movement: 2,
  international_relations: 1,
  economy_advanced: 3,
  biotechnology: 1,
};

/** GK topic weights for RRB NTPC / SM. English is deliberately absent. */
export const RRB_TOPIC_IMPORTANCE: Record<string, Importance> = {
  history: 3,
  polity: 3,
  geography: 3,
  economics: 2,
  physics: 2,
  chemistry: 2,
  biology: 2,
  sports: 2,
  abbreviations: 1,
  arts: 2,
  technology: 2,
  computer: 3,
  environment: 2,
  inventions: 1,
  famous_people: 2,
  awards: 2,
  world_org: 2,
  books_authors: 1,
  famous_places: 2,
  days_years: 1,
  govt_schemes: 2,
  constitution_special: 3,
  national_movement: 2,
  international_relations: 1,
  economy_advanced: 2,
  biotechnology: 1,
};

/** Chapter-level overrides for SSC CGL: Quant + Reasoning + English. */
export const SSC_CHAPTER_IMPORTANCE: Record<string, Importance> = {
  // Quantitative Aptitude
  'apt:quant|01_number_system_hcf_lcm': 3,
  'apt:quant|02_simplification': 3,
  'apt:quant|03_percentage': 2,
  'apt:quant|04_profit_loss': 2,
  'apt:quant|05_simple_interest': 2,
  'apt:quant|06_compound_interest': 2,
  'apt:quant|07_ratio_proportion_partnership': 3,
  'apt:quant|08_mixture_alligation': 1,
  'apt:quant|09_average': 2,
  'apt:quant|10_time_work': 2,
  'apt:quant|11_pipes_cistern': 1,
  'apt:quant|12_time_speed_distance': 2,
  'apt:quant|13_trains': 1,
  'apt:quant|14_circular_races': 1,
  'apt:quant|15_boat_stream': 1,
  'apt:quant|16_mensuration_2d': 3,
  'apt:quant|17_mensuration_3d': 3,
  'apt:quant|18_trigonometry': 3,
  'apt:quant|19_height_distance': 2,
  'apt:quant|20_geometry': 3,
  'apt:quant|21_algebra': 3,
  'apt:quant|24_statistics': 3,
  'apt:quant|25_probability': 1,
  'apt:quant|27_data_interpretation': 3,
  // Reasoning
  'apt:reasoning|R01_number_series': 3,
  'apt:reasoning|R02_letter_series': 3,
  'apt:reasoning|R03_coding_decoding': 3,
  'apt:reasoning|R04_analogy': 3,
  'apt:reasoning|R05_classification': 3,
  'apt:reasoning|R06_blood_relation': 2,
  'apt:reasoning|R07_direction_distance': 1,
  'apt:reasoning|R08_syllogism': 2,
  'apt:reasoning|R09_math_operations': 3,
  'apt:reasoning|R10_order_ranking': 1,
  'apt:reasoning|R11_calendar': 1,
  'apt:reasoning|R12_seating': 2,
  'apt:reasoning|R13_dictionary': 2,
  'apt:reasoning|R14_word_formation': 2,
  'apt:reasoning|R15_meaningful_order': 1,
  'apt:reasoning|R16_arithmetic_operation': 2,
  'apt:reasoning|R17_statement_conclusion': 2,
  'apt:reasoning|R18_clock': 1,
  'apt:reasoning|R19_cube': 1,
  'apt:reasoning|R22_venn_diagram': 1,
  'apt:reasoning|R23_puzzles': 2,
  'apt:reasoning|R24_critical_reasoning': 3,
  'apt:reasoning|R25_data_sufficiency': 2,
  'apt:reasoning|R26_input_output': 1,
  // English (SSC only)
  'english|ch_1': 3,
  'english|ch_2': 3,
  'english|ch_3': 2,
  'english|ch_4': 3,
  'english|ch_5': 2,
  'english|ch_6': 3,
  'english|ch_7': 2,
  'english|ch_8': 3,
  'english|ch_9': 3,
  'english|ch_10': 3,
  'english|ch_11': 2,
  'english|ch_12': 2,
  'english|ch_13': 2,
  'english|ch_14': 3,
  'english|ch_15': 3,
  'english|ch_16': 3,
  'english|ch_17': 1,
};

/** Chapter-level overrides for RRB NTPC / SM: Quant + Reasoning (no English). */
export const RRB_CHAPTER_IMPORTANCE: Record<string, Importance> = {
  // Quantitative Aptitude
  'apt:quant|01_number_system_hcf_lcm': 3,
  'apt:quant|02_simplification': 3,
  'apt:quant|03_percentage': 2,
  'apt:quant|04_profit_loss': 3,
  'apt:quant|05_simple_interest': 2,
  'apt:quant|06_compound_interest': 2,
  'apt:quant|07_ratio_proportion_partnership': 3,
  'apt:quant|08_mixture_alligation': 1,
  'apt:quant|09_average': 3,
  'apt:quant|10_time_work': 2,
  'apt:quant|11_pipes_cistern': 2,
  'apt:quant|12_time_speed_distance': 2,
  'apt:quant|13_trains': 1,
  'apt:quant|14_circular_races': 1,
  'apt:quant|15_boat_stream': 1,
  'apt:quant|16_mensuration_2d': 2,
  'apt:quant|17_mensuration_3d': 2,
  'apt:quant|18_trigonometry': 1,
  'apt:quant|19_height_distance': 1,
  'apt:quant|20_geometry': 2,
  'apt:quant|21_algebra': 3,
  'apt:quant|24_statistics': 2,
  'apt:quant|25_probability': 1,
  'apt:quant|27_data_interpretation': 2,
  // Reasoning
  'apt:reasoning|R01_number_series': 3,
  'apt:reasoning|R02_letter_series': 3,
  'apt:reasoning|R03_coding_decoding': 3,
  'apt:reasoning|R04_analogy': 3,
  'apt:reasoning|R05_classification': 3,
  'apt:reasoning|R06_blood_relation': 3,
  'apt:reasoning|R07_direction_distance': 2,
  'apt:reasoning|R08_syllogism': 2,
  'apt:reasoning|R09_math_operations': 2,
  'apt:reasoning|R10_order_ranking': 1,
  'apt:reasoning|R11_calendar': 1,
  'apt:reasoning|R12_seating': 3,
  'apt:reasoning|R13_dictionary': 1,
  'apt:reasoning|R14_word_formation': 1,
  'apt:reasoning|R15_meaningful_order': 1,
  'apt:reasoning|R16_arithmetic_operation': 1,
  'apt:reasoning|R17_statement_conclusion': 2,
  'apt:reasoning|R18_clock': 1,
  'apt:reasoning|R19_cube': 1,
  'apt:reasoning|R22_venn_diagram': 1,
  'apt:reasoning|R23_puzzles': 3,
  'apt:reasoning|R24_critical_reasoning': 1,
  'apt:reasoning|R25_data_sufficiency': 2,
  'apt:reasoning|R26_input_output': 1,
};

function lookupExamImportance(key: string, exam: 'ssc_cgl' | 'rrb_ntpc_sm'): Importance {
  const chapterMap = exam === 'ssc_cgl' ? SSC_CHAPTER_IMPORTANCE : RRB_CHAPTER_IMPORTANCE;
  const chapterWeight = chapterMap[key];
  if (chapterWeight !== undefined) return chapterWeight;
  if (!key.startsWith('apt:')) {
    const topicMap = exam === 'ssc_cgl' ? SSC_TOPIC_IMPORTANCE : RRB_TOPIC_IMPORTANCE;
    const topic = key.split('|')[0];
    const topicWeight = topicMap[topic];
    if (topicWeight !== undefined) return topicWeight;
  }
  return 2;
}

/** Exam-aware importance: chapter map → GK topic map → 2; `both` takes the higher. */
export function getImportance(key: string, activeExam: ActiveExamMode): Importance {
  if (activeExam === 'both') {
    // English exists only in the SSC catalogue, so in `both` it keeps its SSC weight.
    if (key.startsWith('english|')) return lookupExamImportance(key, 'ssc_cgl');
    return Math.max(
      lookupExamImportance(key, 'ssc_cgl'),
      lookupExamImportance(key, 'rrb_ntpc_sm')
    ) as Importance;
  }
  return lookupExamImportance(key, activeExam);
}

// ---------------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------------

export type StudySubjectId = 'gk' | 'maths' | 'reasoning' | 'english';

export interface StudyCatalogSource {
  bankTopics: { id: string; name: string; chapters: { id: string; name: string }[] }[];
  aptSubjects: { id: string; name: string; chapters: { id: string; name: string }[] }[];
}

export interface StudyChapter {
  key: string;
  subjectId: StudySubjectId;
  subjectLabel: string;
  subjectColor: string;
  groupName: string;
  chapterName: string;
  importance: Importance;
  route: string;
}

export interface StudyGroup {
  name: string;
  subjectId: StudySubjectId;
  importance: Importance;
  chapters: StudyChapter[];
}

export interface StudySubject {
  id: StudySubjectId;
  label: string;
  color: string;
  groups: StudyGroup[];
  chapters: StudyChapter[];
}

export interface StudyCatalog {
  subjects: StudySubject[];
  chapters: StudyChapter[];
  byKey: Record<string, StudyChapter>;
}

const SUBJECT_META: Record<StudySubjectId, { label: string; color: string }> = {
  gk: { label: 'GK', color: '#059669' },
  maths: { label: 'Maths', color: '#d97706' },
  reasoning: { label: 'Reasoning', color: '#7c3aed' },
  english: { label: 'English', color: '#0284c7' },
};

function maxImportance(chapters: StudyChapter[]): Importance {
  if (chapters.length === 0) return 2;
  let max: Importance = 1;
  for (const ch of chapters) {
    if (ch.importance > max) max = ch.importance;
  }
  return max;
}

/**
 * Build the tracker catalogue for the active exam.
 * GK = bank topics except English; Maths/Reasoning = aptitude subjects;
 * English = bank topic `english` (excluded in `rrb_ntpc_sm`).
 */
export function getStudyCatalog(source: StudyCatalogSource, activeExam: ActiveExamMode): StudyCatalog {
  const subjects: StudySubject[] = [];
  const allChapters: StudyChapter[] = [];
  const byKey: Record<string, StudyChapter> = {};
  const bankTopics = source.bankTopics ?? [];
  const aptSubjects = source.aptSubjects ?? [];

  const addSubject = (
    id: StudySubjectId,
    groups: StudyGroup[]
  ) => {
    const meta = SUBJECT_META[id];
    const chapters: StudyChapter[] = [];
    for (const group of groups) {
      group.chapters.sort((a, b) => 0); // preserve source order explicitly
      chapters.push(...group.chapters);
    }
    for (const ch of chapters) {
      allChapters.push(ch);
      byKey[ch.key] = ch;
    }
    subjects.push({ id, label: meta.label, color: meta.color, groups, chapters });
  };

  const makeChapter = (
    subjectId: StudySubjectId,
    groupName: string,
    chapterName: string,
    key: string,
    route: string
  ): StudyChapter => ({
    key,
    subjectId,
    subjectLabel: SUBJECT_META[subjectId].label,
    subjectColor: SUBJECT_META[subjectId].color,
    groupName,
    chapterName,
    importance: getImportance(key, activeExam),
    route,
  });

  // GK: one group per bank topic (excluding English).
  const gkGroups: StudyGroup[] = [];
  for (const topic of bankTopics) {
    if (topic.id === 'english') continue;
    const chapters = (topic.chapters ?? []).map((ch) =>
      makeChapter(
        'gk',
        topic.name,
        ch.name,
        `${topic.id}|${ch.id}`,
        `/chapter/${topic.id}/${ch.id}`
      )
    );
    gkGroups.push({
      name: topic.name,
      subjectId: 'gk',
      importance: maxImportance(chapters),
      chapters,
    });
  }
  addSubject('gk', gkGroups);

  const addAptSubject = (subjectId: 'maths' | 'reasoning', aptId: 'quant' | 'reasoning', fallbackName: string) => {
    const apt = aptSubjects.find((s) => s.id === aptId);
    const groupName = apt?.name ?? fallbackName;
    const chapters = (apt?.chapters ?? []).map((ch) =>
      makeChapter(
        subjectId,
        groupName,
        ch.name,
        `apt:${aptId}|${ch.id}`,
        `/study/aptitude/${aptId}/${ch.id}`
      )
    );
    addSubject(subjectId, [
      { name: groupName, subjectId, importance: maxImportance(chapters), chapters },
    ]);
  };
  addAptSubject('maths', 'quant', 'Quantitative Aptitude');
  addAptSubject('reasoning', 'reasoning', 'Reasoning');

  if (activeExam !== 'rrb_ntpc_sm') {
    const english = bankTopics.find((t) => t.id === 'english');
    const groupName = english?.name ?? 'English';
    const chapters = (english?.chapters ?? []).map((ch) =>
      makeChapter(
        'english',
        groupName,
        ch.name,
        `english|${ch.id}`,
        `/chapter/english/${ch.id}`
      )
    );
    addSubject('english', [
      { name: groupName, subjectId: 'english', importance: maxImportance(chapters), chapters },
    ]);
  }

  return { subjects, chapters: allChapters, byKey };
}

// ---------------------------------------------------------------------------
// Calendar dates (YYYY-MM-DD, pure calendar arithmetic — no local timezone)
// ---------------------------------------------------------------------------

const MS_PER_DAY = 86_400_000;

function parseISOParts(iso: unknown): [number, number, number] | null {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1) return null;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const maxDay = m === 2 ? (leap ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31;
  if (d > maxDay) return null;
  return [y, m, d];
}

function isValidISODateLocal(value: unknown): value is string {
  return parseISOParts(value) !== null;
}

function isoToUtcMs(iso: string): number | null {
  const parts = parseISOParts(iso);
  if (!parts) return null;
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function formatUtcDate(ms: number): string {
  const d = new Date(ms);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Add (or subtract) whole calendar days to a YYYY-MM-DD date. Invalid input is returned unchanged. */
export function addDaysISO(iso: string, days: number): string {
  const ms = isoToUtcMs(iso);
  if (ms === null) return iso;
  return formatUtcDate(ms + Math.trunc(days) * MS_PER_DAY);
}

/** Whole calendar days from `fromISO` to `toISO` (positive when `toISO` is later). NaN on invalid input. */
export function daysBetweenISO(fromISO: string, toISO: string): number {
  const a = isoToUtcMs(fromISO);
  const b = isoToUtcMs(toISO);
  if (a === null || b === null) return NaN;
  return Math.round((b - a) / MS_PER_DAY);
}

// ---------------------------------------------------------------------------
// Records, transitions, status, coverage
// ---------------------------------------------------------------------------

export interface StudyRecord {
  studiedOn: string;
  lastOn: string;
  revisions: number;
  nextReviewOn: string;
}

export function markStudied(todayISO: string): StudyRecord {
  return {
    studiedOn: todayISO,
    lastOn: todayISO,
    revisions: 0,
    nextReviewOn: addDaysISO(todayISO, STUDY_REVIEW_DAYS[0]),
  };
}

export function markRevised(record: StudyRecord, todayISO: string): StudyRecord {
  const newRevisions = record.revisions + 1;
  const gapIndex = Math.min(newRevisions, STUDY_REVIEW_DAYS.length - 1);
  return {
    studiedOn: record.studiedOn,
    lastOn: todayISO,
    revisions: newRevisions,
    nextReviewOn: addDaysISO(todayISO, STUDY_REVIEW_DAYS[gapIndex]),
  };
}

export type StudyState = 'new' | 'due' | 'studied' | 'revising' | 'strong';

export interface StudyStatus {
  state: StudyState;
  label: string;
  dueText: string;
}

export function getStudyStatus(record: StudyRecord | undefined, todayISO: string): StudyStatus {
  if (!record) {
    return { state: 'new', label: 'Not studied', dueText: '' };
  }
  if (record.nextReviewOn <= todayISO) {
    const overdue = daysBetweenISO(record.nextReviewOn, todayISO);
    return {
      state: 'due',
      label: 'Due for revision',
      dueText: overdue <= 0 ? 'Due today' : `${overdue} day${overdue === 1 ? '' : 's'} overdue`,
    };
  }
  const inDays = daysBetweenISO(todayISO, record.nextReviewOn);
  const dayWord = `day${inDays === 1 ? '' : 's'}`;
  if (record.revisions === 0) {
    return {
      state: 'studied',
      label: `Studied · revise in ${inDays} ${dayWord}`,
      dueText: '',
    };
  }
  if (record.revisions < 4) {
    return {
      state: 'revising',
      label: `Revised ${record.revisions}× · in ${inDays} ${dayWord}`,
      dueText: '',
    };
  }
  return {
    state: 'strong',
    label: `Strong · revised ${record.revisions}×`,
    dueText: '',
  };
}

export interface SubjectCoverage {
  subjectId: StudySubjectId;
  label: string;
  color: string;
  total: number;
  studied: number;
  revised: number;
}

export function getSubjectCoverage(
  catalog: StudyCatalog,
  records: Record<string, StudyRecord>
): SubjectCoverage[] {
  return catalog.subjects.map((subject) => {
    let studied = 0;
    let revised = 0;
    for (const ch of subject.chapters) {
      const rec = records[ch.key];
      if (rec) {
        studied += 1;
        if (rec.revisions >= 1) revised += 1;
      }
    }
    return {
      subjectId: subject.id,
      label: subject.label,
      color: subject.color,
      total: subject.chapters.length,
      studied,
      revised,
    };
  });
}

// ---------------------------------------------------------------------------
// Day log + sanitizers
// ---------------------------------------------------------------------------

export type StudyActionKind = 'study' | 'revise';

export interface StudyLogEntry {
  key: string;
  kind: StudyActionKind;
  at: number;
}

/** dateISO -> entries (oldest-first within the day). */
export type StudyLog = Record<string, StudyLogEntry[]>;

const MAX_RECORD_KEYS = 1000;
const MAX_LOG_DAYS = 90;
const MAX_LOG_ENTRIES_PER_DAY = 200;
const MAX_KEY_PART_CHARS = 80;
const MAX_KEY_CHARS = 180;
const MAX_REVISIONS = 100;

export function isValidStudyKey(key: unknown): key is string {
  if (typeof key !== 'string' || key.length === 0 || key.length > MAX_KEY_CHARS) return false;
  const body = key.startsWith('apt:') ? key.slice(4) : key;
  const parts = body.split('|');
  return (
    parts.length === 2 &&
    parts.every((p) => p.length > 0 && p.length <= MAX_KEY_PART_CHARS)
  );
}

export function loggedToday(log: StudyLog, todayISO: string, key: string): boolean {
  const entries = log[todayISO];
  return Array.isArray(entries) && entries.some((e) => e && e.key === key);
}

function trimLogToRecentDays(log: StudyLog): StudyLog {
  const dates = Object.keys(log).sort();
  if (dates.length <= MAX_LOG_DAYS) return log;
  const kept = dates.slice(dates.length - MAX_LOG_DAYS);
  const out: StudyLog = {};
  for (const date of kept) out[date] = log[date];
  return out;
}

export function appendStudyLog(log: StudyLog, todayISO: string, entry: StudyLogEntry): StudyLog {
  const next: StudyLog = { ...log };
  const list = Array.isArray(next[todayISO]) ? [...next[todayISO]] : [];
  list.push(entry);
  if (list.length > MAX_LOG_ENTRIES_PER_DAY) {
    list.splice(0, list.length - MAX_LOG_ENTRIES_PER_DAY);
  }
  next[todayISO] = list;
  return trimLogToRecentDays(next);
}

export function removeItemFromDayLog(log: StudyLog, todayISO: string, key: string): StudyLog {
  const entries = log[todayISO];
  if (!Array.isArray(entries)) return log;
  const filtered = entries.filter((e) => e.key !== key);
  const next: StudyLog = { ...log };
  if (filtered.length === 0) delete next[todayISO];
  else next[todayISO] = filtered;
  return next;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function sanitizeStudyRecords(raw: unknown): Record<string, StudyRecord> {
  const out: Record<string, StudyRecord> = {};
  if (!isPlainObject(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    if (Object.keys(out).length >= MAX_RECORD_KEYS) break;
    if (!isValidStudyKey(key) || !isPlainObject(value)) continue;
    const { studiedOn, lastOn, nextReviewOn, revisions } = value;
    if (
      !isValidISODateLocal(studiedOn) ||
      !isValidISODateLocal(lastOn) ||
      !isValidISODateLocal(nextReviewOn)
    ) {
      continue;
    }
    if (typeof revisions !== 'number' || !Number.isFinite(revisions)) continue;
    out[key] = {
      studiedOn,
      lastOn,
      revisions: Math.min(MAX_REVISIONS, Math.max(0, Math.floor(revisions))),
      nextReviewOn,
    };
  }
  return out;
}

export function sanitizeStudyLog(raw: unknown): StudyLog {
  const out: StudyLog = {};
  if (!isPlainObject(raw)) return out;
  const validDates = Object.keys(raw)
    .filter((date) => isValidISODateLocal(date) && Array.isArray(raw[date]))
    .sort()
    .slice(-MAX_LOG_DAYS);
  for (const date of validDates) {
    const list = raw[date] as unknown[];
    const entries: StudyLogEntry[] = [];
    for (const item of list) {
      if (entries.length >= MAX_LOG_ENTRIES_PER_DAY) break;
      if (!isPlainObject(item)) continue;
      const { key, kind, at } = item;
      if (!isValidStudyKey(key)) continue;
      if (kind !== 'study' && kind !== 'revise') continue;
      if (typeof at !== 'number' || !Number.isFinite(at) || at <= 0) continue;
      entries.push({ key, kind, at });
    }
    if (entries.length > 0) out[date] = entries;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Due list, suggestions
// ---------------------------------------------------------------------------

export interface DueStudyItem extends StudyChapter {
  record: StudyRecord;
  daysOverdue: number;
}

export function getDueItems(
  catalog: StudyCatalog,
  records: Record<string, StudyRecord>,
  todayISO: string
): DueStudyItem[] {
  const due: DueStudyItem[] = [];
  for (const ch of catalog.chapters) {
    const record = records[ch.key];
    if (!record) continue;
    if (record.nextReviewOn <= todayISO) {
      due.push({
        ...ch,
        record,
        daysOverdue: Math.max(0, daysBetweenISO(record.nextReviewOn, todayISO)),
      });
    }
  }
  due.sort(
    (a, b) =>
      b.importance - a.importance ||
      cmpStr(a.record.nextReviewOn, b.record.nextReviewOn) ||
      cmpStr(a.key, b.key)
  );
  return due;
}

function cmpStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export type StudySuggestionKind = 'due' | 'weak' | 'new' | 'fallback';

export interface StudySuggestion {
  key: string;
  kind: StudySuggestionKind;
  reasonLabel: string;
  action: 'study' | 'revise';
  status: string;
  importance: Importance;
  subjectId: StudySubjectId;
  subjectLabel: string;
  subjectColor: string;
  groupName: string;
  chapterName: string;
  route: string;
}

export interface StudySuggestionInput {
  todayISO: string;
  records: Record<string, StudyRecord>;
  log: StudyLog;
  catalog: StudyCatalog;
  weakChapters: WeakChapter[];
  roll: number;
}

function toSuggestion(
  ch: StudyChapter,
  kind: StudySuggestionKind,
  reasonLabel: string,
  action: 'study' | 'revise',
  status: string
): StudySuggestion {
  return {
    key: ch.key,
    kind,
    reasonLabel,
    action,
    status,
    importance: ch.importance,
    subjectId: ch.subjectId,
    subjectLabel: ch.subjectLabel,
    subjectColor: ch.subjectColor,
    groupName: ch.groupName,
    chapterName: ch.chapterName,
    route: ch.route,
  };
}

/** Rotate each importance tier's ordered list by `roll`, never crossing tiers. */
function rotateTiers<T>(items: T[], importanceOf: (item: T) => Importance, roll: number): T[] {
  const out: T[] = [];
  for (const tier of [3, 2, 1] as const) {
    const list = items.filter((item) => importanceOf(item) === tier);
    if (list.length === 0) continue;
    const offset = ((Math.trunc(roll) % list.length) + list.length) % list.length;
    out.push(...list.slice(offset), ...list.slice(0, offset));
  }
  return out;
}

interface WeakReasonInput {
  accuracy: number | null;
  mistakeCount: number;
}

function weakReason(w: WeakReasonInput): string {
  if (typeof w.accuracy === 'number' && Number.isFinite(w.accuracy)) {
    return `Weak area · ${w.accuracy}% accuracy`;
  }
  if (w.mistakeCount > 0) {
    return `Weak area · ${w.mistakeCount} mistake${w.mistakeCount === 1 ? '' : 's'} saved`;
  }
  return 'Weak area';
}

export function getStudySuggestions(input: StudySuggestionInput, limit = 3): StudySuggestion[] {
  const { todayISO, records, log, catalog, weakChapters, roll } = input;
  if (limit <= 0) return [];

  // 1. Due pool
  const duePool = rotateTiers(
    getDueItems(catalog, records, todayISO)
      .filter((item) => !loggedToday(log, todayISO, item.key))
      .map((item) => ({
        importance: item.importance,
        suggestion: toSuggestion(
          item,
          'due',
          item.daysOverdue === 0
            ? 'Due for revision · due today'
            : `Due for revision · ${item.daysOverdue} day${item.daysOverdue === 1 ? '' : 's'} overdue`,
          'revise',
          getStudyStatus(item.record, todayISO).label
        ),
      })),
    (x) => x.importance,
    roll
  ).map((x) => x.suggestion);

  // 2. Weak pool (preserve input order inside a tier, importance desc first)
  const weakSeen = new Set<string>();
  const weakItems: { importance: Importance; suggestion: StudySuggestion }[] = [];
  for (const w of weakChapters) {
    if (!w || weakSeen.has(w.key)) continue;
    const chapter = catalog.byKey[w.key];
    if (!chapter) continue;
    if (loggedToday(log, todayISO, chapter.key)) continue;
    weakSeen.add(w.key);
    const record = records[chapter.key];
    weakItems.push({
      importance: chapter.importance,
      suggestion: toSuggestion(
        chapter,
        'weak',
        weakReason(w),
        record ? 'revise' : 'study',
        getStudyStatus(record, todayISO).label
      ),
    });
  }
  weakItems.sort((a, b) => b.importance - a.importance);
  const weakPool = rotateTiers(weakItems, (x) => x.importance, roll).map((x) => x.suggestion);

  // 3. New pool: not studied, not logged, tier first, balanced across subjects
  const newByTier: Record<Importance, StudySuggestion[]> = { 3: [], 2: [], 1: [] };
  for (const tier of [3, 2, 1] as const) {
    const queues = catalog.subjects
      .map((subject, order) => {
        const total = subject.chapters.length;
        let studied = 0;
        for (const ch of subject.chapters) if (records[ch.key]) studied += 1;
        const coverage = total > 0 ? studied / total : 0;
        const items = subject.chapters
          .filter(
            (ch) =>
              ch.importance === tier &&
              !records[ch.key] &&
              !loggedToday(log, todayISO, ch.key)
          )
          .map((ch) =>
            toSuggestion(ch, 'new', 'Not studied yet', 'study', getStudyStatus(undefined, todayISO).label)
          );
        return { coverage, order, items };
      })
      .filter((q) => q.items.length > 0);
    queues.sort((a, b) => a.coverage - b.coverage || a.order - b.order);
    let added = true;
    while (added) {
      added = false;
      for (const q of queues) {
        const next = q.items.shift();
        if (next) {
          newByTier[tier].push(next);
          added = true;
        }
      }
    }
  }
  const newFlat = [...newByTier[3], ...newByTier[2], ...newByTier[1]];
  const newPool = rotateTiers(newFlat, (x) => x.importance, roll);

  // 4. Fallback pool: studied items not yet logged today, oldest review first
  const fallbackItems = catalog.chapters
    .filter((ch) => records[ch.key] && !loggedToday(log, todayISO, ch.key))
    .map((ch) => ({ importance: ch.importance, chapter: ch, record: records[ch.key] }))
    .sort(
      (a, b) =>
        b.importance - a.importance ||
        cmpStr(a.record.lastOn, b.record.lastOn) ||
        cmpStr(a.chapter.key, b.chapter.key)
    );
  const fallbackPool = rotateTiers(fallbackItems, (x) => x.importance, roll).map(
    ({ chapter, record }) => {
      const daysAgo = daysBetweenISO(record.lastOn, todayISO);
      const reason =
        daysAgo <= 0
          ? 'Last revised today'
          : `Last revised ${daysAgo} day${daysAgo === 1 ? '' : 's'} ago`;
      return toSuggestion(
        chapter,
        'fallback',
        reason,
        'revise',
        getStudyStatus(record, todayISO).label
      );
    }
  );

  const pools = { due: duePool, weak: weakPool, new: newPool, fallback: fallbackPool };
  const used = new Set<string>();
  const takeUnused = (pool: StudySuggestion[]): StudySuggestion | undefined => {
    while (pool.length > 0) {
      const next = pool.shift() as StudySuggestion;
      if (!used.has(next.key)) {
        used.add(next.key);
        return next;
      }
    }
    return undefined;
  };

  const out: StudySuggestion[] = [];
  for (let slot = 0; slot < limit; slot += 1) {
    const order: StudySuggestion[][] =
      slot < 2
        ? [pools.due, pools.weak, pools.new, pools.fallback]
        : [pools.weak, pools.new, pools.due, pools.fallback];
    let pick: StudySuggestion | undefined;
    for (const pool of order) {
      pick = takeUnused(pool);
      if (pick) break;
    }
    if (!pick) break;
    out.push(pick);
  }
  return out;
}
