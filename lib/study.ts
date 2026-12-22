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

export interface PriorityCoverage {
  importance: Importance;
  total: number;
  studied: number;
  revised: number;
}

export interface StudyCoverage {
  overall: { total: number; studied: number; revised: number };
  byPriority: PriorityCoverage[];
  bySubject: SubjectCoverage[];
}

/** Coverage split by overall, priority tier (High/Medium/Normal) and subject. */
export function getStudyCoverage(
  catalog: StudyCatalog,
  records: Record<string, StudyRecord>
): StudyCoverage {
  const overall = { total: 0, studied: 0, revised: 0 };
  const tiers: Record<Importance, PriorityCoverage> = {
    3: { importance: 3, total: 0, studied: 0, revised: 0 },
    2: { importance: 2, total: 0, studied: 0, revised: 0 },
    1: { importance: 1, total: 0, studied: 0, revised: 0 },
  };
  for (const ch of catalog.chapters) {
    overall.total += 1;
    const row = tiers[ch.importance];
    row.total += 1;
    const record = records[ch.key];
    if (!record) continue;
    overall.studied += 1;
    row.studied += 1;
    if (record.revisions >= 1) {
      overall.revised += 1;
      row.revised += 1;
    }
  }
  return {
    overall,
    byPriority: [tiers[3], tiers[2], tiers[1]],
    bySubject: getSubjectCoverage(catalog, records),
  };
}

// ---------------------------------------------------------------------------
// Day log + sanitizers
// ---------------------------------------------------------------------------

export type StudyActionKind = 'study' | 'revise';

export interface StudyLogEntry {
  key: string;
  kind: StudyActionKind;
  at: number;
  /** Record before this action (`null` = none); kept for same-day undo. */
  prevRecord?: StudyRecord | null;
}

/** dateISO -> entries (oldest-first within the day). */
export type StudyLog = Record<string, StudyLogEntry[]>;

// Kept well above the current ~1,000 catalogue chapters so content growth
// never silently drops valid study records during sanitization.
const MAX_RECORD_KEYS = 10_000;
const MAX_LOG_DAYS = 90;
const MAX_LOG_ENTRIES_PER_DAY = 200;
const MAX_PICKS_PER_DAY = 20;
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

/**
 * Undo one chapter's mark made today: removes the day-log entry and restores
 * the record it replaced (`prevRecord`). Legacy entries without `prevRecord`
 * fall back to a best-effort rollback.
 */
export function undoStudyMark(
  records: Record<string, StudyRecord>,
  log: StudyLog,
  todayISO: string,
  key: string
): { records: Record<string, StudyRecord>; log: StudyLog; undone: boolean } {
  const entries = log[todayISO];
  if (!Array.isArray(entries)) return { records, log, undone: false };
  let index = -1;
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i]?.key === key) {
      index = i;
      break;
    }
  }
  if (index === -1) return { records, log, undone: false };

  const entry = entries[index];
  const remaining = entries.filter((_, i) => i !== index);
  const nextLog: StudyLog = { ...log };
  if (remaining.length === 0) delete nextLog[todayISO];
  else nextLog[todayISO] = remaining;

  const nextRecords: Record<string, StudyRecord> = { ...records };
  if (entry.prevRecord === null) {
    delete nextRecords[key];
  } else if (entry.prevRecord !== undefined) {
    nextRecords[key] = entry.prevRecord;
  } else if (entry.kind === 'study') {
    if (nextRecords[key] && nextRecords[key].revisions === 0) delete nextRecords[key];
  } else if (nextRecords[key] && nextRecords[key].revisions > 0) {
    // Legacy revise entry: the exact prior dates are unknown.
    nextRecords[key] = { ...nextRecords[key], revisions: nextRecords[key].revisions - 1 };
  }
  return { records: nextRecords, log: nextLog, undone: true };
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

function sanitizePrevRecord(raw: unknown): StudyRecord | null | undefined {
  if (raw === null) return null;
  if (!isPlainObject(raw)) return undefined;
  const { studiedOn, lastOn, nextReviewOn, revisions } = raw;
  if (
    !isValidISODateLocal(studiedOn) ||
    !isValidISODateLocal(lastOn) ||
    !isValidISODateLocal(nextReviewOn)
  ) {
    return undefined;
  }
  if (typeof revisions !== 'number' || !Number.isFinite(revisions)) return undefined;
  return {
    studiedOn,
    lastOn,
    revisions: Math.min(MAX_REVISIONS, Math.max(0, Math.floor(revisions))),
    nextReviewOn,
  };
}

export function sanitizeStudyLog(raw: unknown): StudyLog {
  const out: StudyLog = {};
  if (!isPlainObject(raw)) return out;
  const validDates = Object.keys(raw)
    .filter((date) => isValidISODateLocal(date) && Array.isArray(raw[date]))
    .sort()
    .slice(-MAX_LOG_DAYS);
  // Undo only applies to today, so prevRecord is kept on the newest day only
  // (bounds the persisted size).
  const newestDate = validDates[validDates.length - 1];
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
      const prevRecord = date === newestDate ? sanitizePrevRecord(item.prevRecord) : undefined;
      entries.push({
        key,
        kind,
        at,
        ...(prevRecord !== undefined ? { prevRecord } : {}),
      });
    }
    if (entries.length > 0) out[date] = entries;
  }
  return out;
}

/** dateISO -> chapter keys the user picked into that day's plan. */
export type StudyPicks = Record<string, string[]>;

export function sanitizeStudyPicks(raw: unknown): StudyPicks {
  const out: StudyPicks = {};
  if (!isPlainObject(raw)) return out;
  const dates = Object.keys(raw)
    .filter((date) => isValidISODateLocal(date) && Array.isArray(raw[date]))
    .sort()
    .slice(-MAX_LOG_DAYS);
  for (const date of dates) {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of raw[date] as unknown[]) {
      if (list.length >= MAX_PICKS_PER_DAY) break;
      if (!isValidStudyKey(item) || seen.has(item)) continue;
      seen.add(item);
      list.push(item);
    }
    if (list.length > 0) out[date] = list;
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

interface StudyPools {
  due: StudySuggestion[];
  weak: StudySuggestion[];
  new: StudySuggestion[];
  fallback: StudySuggestion[];
}

/** Unrotated candidate pools in base order (shared by suggestions and the daily plan). */
function buildStudyPools(
  input: StudySuggestionInput,
  exclude?: ReadonlySet<string>
): StudyPools {
  const { todayISO, records, log, catalog, weakChapters } = input;

  // 1. Due pool: importance desc -> most overdue -> key (getDueItems sorts).
  const duePool = getDueItems(catalog, records, todayISO)
    .filter((item) => !loggedToday(log, todayISO, item.key) && !exclude?.has(item.key))
    .map((item) =>
      toSuggestion(
        item,
        'due',
        item.daysOverdue === 0
          ? 'Due for revision · due today'
          : `Due for revision · ${item.daysOverdue} day${item.daysOverdue === 1 ? '' : 's'} overdue`,
        'revise',
        getStudyStatus(item.record, todayISO).label
      )
    );

  // 2. Weak pool (preserve input order inside a tier, importance desc first).
  const weakSeen = new Set<string>();
  const weakItems: { importance: Importance; suggestion: StudySuggestion }[] = [];
  for (const w of weakChapters) {
    if (!w || weakSeen.has(w.key)) continue;
    const chapter = catalog.byKey[w.key];
    if (!chapter) continue;
    if (loggedToday(log, todayISO, chapter.key)) continue;
    if (exclude?.has(chapter.key)) continue;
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
  const weakPool = weakItems.map((x) => x.suggestion);

  // 3. New pool: not studied, not logged, tier first, balanced across subjects.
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
              !loggedToday(log, todayISO, ch.key) &&
              !exclude?.has(ch.key)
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
  const newPool = [...newByTier[3], ...newByTier[2], ...newByTier[1]];

  // 4. Fallback pool: studied items not yet logged today, oldest review first.
  const fallbackItems = catalog.chapters
    .filter(
      (ch) =>
        records[ch.key] && !loggedToday(log, todayISO, ch.key) && !exclude?.has(ch.key)
    )
    .map((ch) => ({ importance: ch.importance, chapter: ch, record: records[ch.key] }))
    .sort(
      (a, b) =>
        b.importance - a.importance ||
        cmpStr(a.record.lastOn, b.record.lastOn) ||
        cmpStr(a.chapter.key, b.chapter.key)
    );
  const fallbackPool = fallbackItems.map(({ chapter, record }) => {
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
  });

  return { due: duePool, weak: weakPool, new: newPool, fallback: fallbackPool };
}

export function getStudySuggestions(input: StudySuggestionInput, limit = 3): StudySuggestion[] {
  if (limit <= 0) return [];
  const { roll } = input;
  const base = buildStudyPools(input);
  const pools = {
    due: rotateTiers(base.due, (x) => x.importance, roll),
    weak: rotateTiers(base.weak, (x) => x.importance, roll),
    new: rotateTiers(base.new, (x) => x.importance, roll),
    fallback: rotateTiers(base.fallback, (x) => x.importance, roll),
  };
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

// ---------------------------------------------------------------------------
// Daily plan (budget-aware, balanced)
// ---------------------------------------------------------------------------

// Base minutes per item kind. Bounds mirror DAILY_MINUTES_MIN / DAILY_MINUTES_MAX
// in lib/limits.ts (kept local to stay import-free).
export const PLAN_ITEM_MINUTES: Record<StudySuggestionKind, number> = {
  due: 10,
  weak: 15,
  new: 20,
  fallback: 10,
};
export const PLAN_MIN_BUDGET_MINUTES = 10;
export const PLAN_MAX_BUDGET_MINUTES = 720;
/** Absolute cap on blocks per day; a long day deepens the blocks, not the list. */
export const PLAN_MAX_ITEMS = 12;
export const PLAN_DUE_CAP_MIN_BUDGET = 45;
export const PLAN_DUE_BUDGET_RATIO = 0.6;
/** Maximum overdue revisions in one day's plan; the rest stay deferred. */
export const PLAN_MAX_DUE_ITEMS = 4;

function clampBudget(budgetMinutes: number): number {
  const raw = Number.isFinite(budgetMinutes) ? budgetMinutes : 45;
  return Math.round(
    Math.min(PLAN_MAX_BUDGET_MINUTES, Math.max(PLAN_MIN_BUDGET_MINUTES, raw))
  );
}

/**
 * Estimated minutes for one block: grows ×1 → ×3 with the budget, so an
 * 8-hour day means 12 deeper blocks (40–60 min), not 24 shallow ones.
 */
export function planItemMinutes(kind: StudySuggestionKind, budgetMinutes: number): number {
  const budget = clampBudget(budgetMinutes);
  const scale = Math.min(3, Math.max(1, budget / 240));
  return Math.round(PLAN_ITEM_MINUTES[kind] * scale);
}

/** How many blocks a plan may hold: 3 on small budgets, 12 from 5 hours up. */
export function planItemCap(budgetMinutes: number): number {
  const budget = clampBudget(budgetMinutes);
  return Math.max(3, Math.min(PLAN_MAX_ITEMS, Math.round(budget / 25)));
}

export interface DailyPlanItem {
  suggestion: StudySuggestion;
  estMinutes: number;
}

export interface DailyPlanResult {
  items: DailyPlanItem[];
  plannedMinutes: number;
  deferredDueCount: number;
}

/**
 * Fill a day's plan to the time budget: due revisions first (capped on roomy
 * budgets so weak/new chapters aren't starved), then weak, then new by
 * importance tier, backfilling leftover time only when those run out.
 */
export function getDailyPlan(input: StudySuggestionInput, budgetMinutes: number): DailyPlanResult {
  const budget = clampBudget(budgetMinutes);
  return getDailyPlanLimited(input, budget, planItemCap(budget));
}

/** Plan limited by both time and a slot count, never using `exclude` keys. */
function getDailyPlanLimited(
  input: StudySuggestionInput,
  budgetMinutes: number,
  slotLimit: number,
  exclude?: ReadonlySet<string>
): DailyPlanResult {
  const budget = clampBudget(budgetMinutes);
  const maxItems = Math.max(0, Math.min(PLAN_MAX_ITEMS, Math.floor(slotLimit)));
  const estFor = (s: StudySuggestion) => planItemMinutes(s.kind, budget);
  const base = buildStudyPools(input, exclude);
  const rotate = (list: StudySuggestion[]): StudySuggestion[] =>
    input.roll > 0 ? rotateTiers(list, (x) => x.importance, input.roll) : list;

  // Dedupe in priority order: due -> weak -> new -> fallback (first wins).
  const seen = new Set<string>();
  const dedupe = (list: StudySuggestion[]) =>
    list.filter((s) => {
      if (seen.has(s.key)) return false;
      seen.add(s.key);
      return true;
    });
  const dueItems = dedupe(rotate(base.due));
  const weakItems = dedupe(rotate(base.weak));
  const newItems = dedupe(rotate(base.new));
  const fallbackItems = dedupe(rotate(base.fallback));

  const items: DailyPlanItem[] = [];
  let plannedMinutes = 0;
  const take = (s: StudySuggestion) => {
    const estMinutes = estFor(s);
    items.push({ suggestion: s, estMinutes });
    plannedMinutes += estMinutes;
  };

  // Pass 1: due revisions, capped on roomy budgets so weak/new items fit.
  const primaryNonDue = [...weakItems, ...newItems];
  let dueBudgetLimit = budget;
  if (budget >= PLAN_DUE_CAP_MIN_BUDGET && primaryNonDue.length > 0) {
    const reserve = estFor(primaryNonDue[0]);
    dueBudgetLimit = Math.max(
      planItemMinutes('due', budget),
      Math.min(Math.floor(budget * PLAN_DUE_BUDGET_RATIO), budget - reserve)
    );
  }
  // Cap overdue revisions per day so a backlog never fills the whole plan;
  // keep at least one slot for weak/new work when it exists.
  const dueSlotLimit =
    maxItems <= 0
      ? 0
      : primaryNonDue.length > 0
        ? Math.min(PLAN_MAX_DUE_ITEMS, Math.max(1, maxItems - 1))
        : Math.min(PLAN_MAX_DUE_ITEMS, maxItems);
  let dueIndex = 0;
  while (dueIndex < dueItems.length && items.length < dueSlotLimit) {
    const est = estFor(dueItems[dueIndex]);
    if (items.length > 0 && plannedMinutes + est > dueBudgetLimit) break;
    take(dueItems[dueIndex]);
    dueIndex += 1;
  }

  // Pass 2: weak, then new. Stop on the first item that does not fit.
  let nonDueExhausted = true;
  for (const s of primaryNonDue) {
    if (items.length >= maxItems) {
      nonDueExhausted = false;
      break;
    }
    const est = estFor(s);
    if (items.length > 0 && plannedMinutes + est > budget) {
      nonDueExhausted = false;
      break;
    }
    take(s);
  }

  // Pass 3: backfill leftover budget only when nothing non-due is left,
  // while still respecting the daily overdue-revision cap.
  if (nonDueExhausted) {
    let dueShown = items.filter((i) => i.suggestion.kind === 'due').length;
    for (const s of [...dueItems.slice(dueIndex), ...fallbackItems]) {
      if (items.length >= maxItems) break;
      if (s.kind === 'due' && dueShown >= PLAN_MAX_DUE_ITEMS) continue;
      const est = estFor(s);
      if (plannedMinutes + est > budget) break;
      take(s);
      if (s.kind === 'due') dueShown += 1;
    }
  }

  const shownDue = items.filter((i) => i.suggestion.kind === 'due').length;
  return {
    items,
    plannedMinutes,
    deferredDueCount: dueItems.length - shownDue,
  };
}

// ---------------------------------------------------------------------------
// Daily target + composed plan (manual picks first, then recommendations)
// ---------------------------------------------------------------------------

export const DEFAULT_STUDY_TARGET = 5;
export const STUDY_TARGET_MIN = 1;
export const STUDY_TARGET_MAX = 12;

/** Clamp the user's daily chapter target to 1..12; missing/invalid -> 5. */
export function sanitizeStudyTarget(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return DEFAULT_STUDY_TARGET;
  return Math.max(STUDY_TARGET_MIN, Math.min(STUDY_TARGET_MAX, Math.floor(raw)));
}

export interface PlannedChapter {
  key: string;
  subjectLabel: string;
  subjectColor: string;
  groupName: string;
  chapterName: string;
  importance: Importance;
  estMinutes: number;
  source: 'picked' | 'recommended';
  /** Short badge: "Your pick", "Recommended" or "Due revision". */
  label: string;
  reasonLabel: string;
  status: string;
  action: 'study' | 'revise';
  route: string;
}

export interface TodayPlanResult {
  items: PlannedChapter[];
  pickedCount: number;
  recommendedCount: number;
  plannedMinutes: number;
  targetChapters: number;
  completedToday: number;
  /** Manual picks alone already exceed the time budget. */
  overBudget: boolean;
  deferredDueCount: number;
}

/** Distinct chapter keys already acted on today. */
export function completedTodayKeys(log: StudyLog, todayISO: string): Set<string> {
  const out = new Set<string>();
  const entries = log[todayISO];
  if (!Array.isArray(entries)) return out;
  for (const e of entries) {
    if (e && typeof e.key === 'string') out.add(e.key);
  }
  return out;
}

/**
 * Compose the day's plan: manual picks first (in order, always kept), then
 * recommendations for the remaining target slots and remaining time.
 */
export function getTodayPlan(
  input: StudySuggestionInput,
  budgetMinutes: number,
  targetChapters: number,
  pickedKeys: string[]
): TodayPlanResult {
  const budget = clampBudget(budgetMinutes);
  const target = sanitizeStudyTarget(targetChapters);

  // Picks: valid catalogue chapters, deduped, order preserved.
  const picked: StudyChapter[] = [];
  const pickedSet = new Set<string>();
  for (const key of pickedKeys) {
    if (pickedSet.has(key)) continue;
    const chapter = input.catalog.byKey[key];
    if (!chapter) continue;
    pickedSet.add(key);
    picked.push(chapter);
  }

  const completed = completedTodayKeys(input.log, input.todayISO);
  let completedOutsidePicks = 0;
  completed.forEach((key) => {
    if (!pickedSet.has(key)) completedOutsidePicks += 1;
  });

  const pickItems: PlannedChapter[] = picked.map((ch) => {
    const record = input.records[ch.key];
    return {
      key: ch.key,
      subjectLabel: ch.subjectLabel,
      subjectColor: ch.subjectColor,
      groupName: ch.groupName,
      chapterName: ch.chapterName,
      importance: ch.importance,
      estMinutes: planItemMinutes(record ? 'weak' : 'new', budget),
      source: 'picked',
      label: 'Your pick',
      reasonLabel: record ? 'Revision picked by you' : 'Picked by you',
      status: getStudyStatus(record, input.todayISO).label,
      action: record ? 'revise' : 'study',
      route: ch.route,
    };
  });
  const pickedMinutes = pickItems.reduce((n, i) => n + i.estMinutes, 0);
  const overBudget = pickedMinutes > budget;

  const remainingBudget = Math.max(0, budget - pickedMinutes);
  const remainingSlots = Math.max(
    0,
    Math.min(PLAN_MAX_ITEMS, target - picked.length - completedOutsidePicks)
  );

  const recommended: PlannedChapter[] = [];
  let deferredDueCount = 0;
  if (!overBudget && remainingSlots > 0 && remainingBudget > 0) {
    const result = getDailyPlanLimited(
      input,
      remainingBudget,
      Math.min(remainingSlots, planItemCap(remainingBudget)),
      pickedSet
    );
    deferredDueCount = result.deferredDueCount;
    for (const item of result.items) {
      const s = item.suggestion;
      recommended.push({
        key: s.key,
        subjectLabel: s.subjectLabel,
        subjectColor: s.subjectColor,
        groupName: s.groupName,
        chapterName: s.chapterName,
        importance: s.importance,
        estMinutes: item.estMinutes,
        source: 'recommended',
        label: s.kind === 'due' ? 'Due revision' : 'Recommended',
        reasonLabel: s.reasonLabel,
        status: s.status,
        action: s.action,
        route: s.route,
      });
    }
  }

  const items = [...pickItems, ...recommended];
  return {
    items,
    pickedCount: pickItems.length,
    recommendedCount: recommended.length,
    plannedMinutes: pickedMinutes + recommended.reduce((n, i) => n + i.estMinutes, 0),
    targetChapters: target,
    completedToday: completed.size,
    overBudget,
    deferredDueCount,
  };
}
