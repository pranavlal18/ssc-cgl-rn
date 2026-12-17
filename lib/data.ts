import bank from '../assets/data/bank.json';
import aptitude from '../assets/data/aptitude.json';
import oneliners from '../assets/data/oneliners.json';
import pyq from '../assets/data/pyq.json';

export interface Question {
  q: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  explain: string;
  passage?: string | null;
  passageGroup?: string | null;
}

function parseQuestion(raw: any): Question {
  if (!raw || !Array.isArray(raw)) {
    return { q: '', options: ['', '', '', ''], answer: 0, explain: '' };
  }
  const ans = raw[2];
  return {
    q: typeof raw[0] === 'string' ? raw[0] : String(raw[0] ?? ''),
    options: [
      String(raw[1]?.[0] ?? ''),
      String(raw[1]?.[1] ?? ''),
      String(raw[1]?.[2] ?? ''),
      String(raw[1]?.[3] ?? ''),
    ],
    answer: ans === 1 || ans === 2 || ans === 3 ? ans : 0,
    explain: typeof raw[3] === 'string' ? raw[3] : '',
    passage: raw[4] ?? null,
    passageGroup: raw[5] ?? null,
  };
}

// ---------------------------------------------------------------------------
// Question bank (GK + English)
// ---------------------------------------------------------------------------

export interface Chapter {
  id: string;
  name: string;
  nameHi?: string;
  questions: Question[];
}

export interface Topic {
  id: string;
  key: string;
  name: string;
  nameHi?: string;
  blurb?: string;
  blurbHi?: string;
  grad?: string[];
  folder?: string;
  chapters: Chapter[];
}

export interface BankData {
  meta: { generated?: string; source?: string; exam?: string };
  topics: Topic[];
}

function parseChapter(ch: any, index: number): Chapter {
  const rawQuestions = ch.qs ?? ch.questions ?? [];
  return {
    // Index-based ids are URL/qid safe (chapter names contain &, /, etc.).
    id: `ch_${index + 1}`,
    name: ch.name ?? ch.title ?? `Chapter ${index + 1}`,
    nameHi: ch.name_hi ?? ch.nameHi,
    questions: (rawQuestions as any[]).map(parseQuestion),
  };
}

function parseTopic(t: any, index: number): Topic {
  const key = t.key ?? t.id ?? `topic_${index}`;
  return {
    id: key,
    key,
    name: t.name ?? '',
    nameHi: t.name_hi ?? t.nameHi,
    blurb: t.blurb,
    blurbHi: t.blurb_hi ?? t.blurbHi,
    grad: t.grad,
    folder: t.folder,
    chapters: (t.chapters ?? []).map((ch: any, i: number) => parseChapter(ch, i)),
  };
}

// ---------------------------------------------------------------------------
// Aptitude (Quant + Reasoning)
// ---------------------------------------------------------------------------

export interface AptitudeSet {
  id: string;
  name: string;
  tier: number;
  questions: Question[];
}

export interface AptitudeLevel {
  id: string;
  name: string;
  sets: AptitudeSet[];
}

export interface AptitudeType {
  id: string;
  name: string;
  sets: AptitudeSet[];
  levels: AptitudeLevel[];
}

export interface AptitudeChapter {
  id: string;
  name: string;
  emoji?: string;
  types: AptitudeType[];
}

export interface AptitudeSubject {
  id: string;
  name: string;
  icon?: string;
  chapters: AptitudeChapter[];
}

function parseAptitudeSet(raw: any, fallbackIndex: number): AptitudeSet {
  return {
    id: raw?.id ?? `set_${fallbackIndex + 1}`,
    name: raw?.name ?? `Set ${fallbackIndex + 1}`,
    tier: typeof raw?.tier === 'number' ? raw.tier : 1,
    questions: (raw?.qs ?? []).map(parseQuestion),
  };
}

function parseAptitudeType(raw: any, index: number): AptitudeType {
  return {
    id: raw?.id ?? `type_${index + 1}`,
    name: raw?.name ?? `Type ${index + 1}`,
    sets: (raw?.sets ?? []).map(parseAptitudeSet),
    levels: (raw?.levels ?? []).map((lv: any, li: number) => ({
      id: lv?.id ?? `level_${li + 1}`,
      name: lv?.name ?? `Level ${li + 1}`,
      sets: (lv?.sets ?? []).map(parseAptitudeSet),
    })),
  };
}

// ---------------------------------------------------------------------------
// One-liners
// ---------------------------------------------------------------------------

export interface OnelinerSubject {
  id: string;
  title: string;
  subtitle?: string;
  icon?: string;
  grad?: string[];
  chapters: OnelinerChapter[];
}

export interface OnelinerChapter {
  id: string;
  title: string;
  items: [string, string][];
}

// ---------------------------------------------------------------------------
// Previous year papers
// ---------------------------------------------------------------------------

export interface PYQExam {
  id: string;
  name: string;
  emoji?: string;
  category?: string;
  paperType?: string;
  /** Declared paper count from the manifest. */
  sets: number;
}

export interface PYQTopic {
  id: string;
  name: string;
  exams: string[];
  setIdx: number[];
}

export interface PYQSection {
  id: string;
  name: string;
  emoji?: string;
  topics: PYQTopic[];
}

export interface PYQSet {
  file: string;
  questions: Question[];
}

// ---------------------------------------------------------------------------

const rawBank = bank as any;
const rawAptitude = aptitude as any;
const rawOneliners = oneliners as any;
const rawPyq = pyq as any;

const bankTopics: Topic[] = (rawBank.topics ?? []).map((t: any, i: number) => parseTopic(t, i));
const aptitudeSubjects: AptitudeSubject[] = (rawAptitude.subjects ?? []).map((s: any) => ({
  id: s.id,
  name: s.name,
  icon: s.icon,
  chapters: (s.chapters ?? []).map((ch: any) => ({
    id: ch.id,
    name: ch.name,
    emoji: ch.emoji,
    types: (ch.types ?? []).map(parseAptitudeType),
  })),
}));

const pyqSections: PYQSection[] = (rawPyq.sections ?? []).map((sec: any) => ({
  id: sec.id,
  name: sec.name,
  emoji: sec.emoji,
  topics: (sec.topics ?? []).map((t: any) => ({
    id: t.id,
    name: t.name,
    exams: t.exams ?? [],
    setIdx: t.set_idx ?? [],
  })),
}));

const pyqSets: PYQSet[] = (rawPyq.sets ?? []).map((s: any) => ({
  file: s.file ?? '',
  questions: (s.qs ?? []).map(parseQuestion),
}));

export const DATA: {
  bank: BankData;
  aptitude: { subjects: AptitudeSubject[] };
  oneliners: { subjects: OnelinerSubject[] };
  pyq: { exams: PYQExam[]; sections: PYQSection[]; sets: PYQSet[] };
} = {
  bank: { meta: rawBank.meta ?? {}, topics: bankTopics },
  aptitude: { subjects: aptitudeSubjects },
  oneliners: {
    subjects: (rawOneliners.subjects ?? []).map((s: any) => ({
      id: s.id,
      title: s.title,
      subtitle: s.subtitle,
      icon: s.icon,
      grad: s.grad,
      chapters: (s.chapters ?? []).map((ch: any) => ({
        id: ch.id,
        title: ch.title,
        items: (ch.items ?? []) as [string, string][],
      })),
    })),
  },
  pyq: {
    exams: (rawPyq.exams ?? []).map((e: any) => ({
      id: e.id,
      name: e.name,
      emoji: e.emoji,
      category: e.category,
      paperType: e.paper_type,
      sets: e.sets ?? 0,
    })),
    sections: pyqSections,
    sets: pyqSets,
  },
};

// ---------------------------------------------------------------------------
// Bank accessors
// ---------------------------------------------------------------------------

export function getTopic(topicId: string): Topic | undefined {
  return DATA.bank.topics.find(t => t.id === topicId);
}

export function getChapter(topicId: string, chapterId: string): Chapter | undefined {
  return getTopic(topicId)?.chapters.find(c => c.id === chapterId);
}

export function getQuestions(topicId: string, chapterId: string): Question[] {
  return getChapter(topicId, chapterId)?.questions ?? [];
}

export function getTopicQuestionCount(topic: Topic): number {
  return topic.chapters.reduce((sum, ch) => sum + ch.questions.length, 0);
}

/** Delimiter-safe question id: `topic|chapter|questionIndex`. */
export function makeQid(topicId: string, chapterId: string, qIndex: number): string {
  return `${topicId}|${chapterId}|${qIndex}`;
}

export interface ParsedQid {
  topicId: string;
  chapterId: string;
  qIndex: number;
}

export function parseQid(qid: string): ParsedQid | null {
  if (typeof qid !== 'string') return null;
  const parts = qid.split('|');
  if (parts.length !== 3) return null;
  const qIndex = Number(parts[2]);
  if (!Number.isInteger(qIndex) || qIndex < 0) return null;
  return { topicId: parts[0], chapterId: parts[1], qIndex };
}

export interface ResolvedQuestion {
  qid: string;
  question: Question;
  topic: Topic;
  chapter: Chapter;
  qIndex: number;
}

export function getQuestionByQid(qid: string): ResolvedQuestion | null {
  const parsed = parseQid(qid);
  if (!parsed) return null;
  const topic = getTopic(parsed.topicId);
  const chapter = topic?.chapters.find(c => c.id === parsed.chapterId);
  const question = chapter?.questions[parsed.qIndex];
  if (!topic || !chapter || !question) return null;
  return { qid, question, topic, chapter, qIndex: parsed.qIndex };
}

export interface QuestionEntry {
  question: Question;
  qid: string;
}

let allEntriesCache: QuestionEntry[] | null = null;
let allQuestionsCache: Question[] | null = null;

/** Every bank question with its qid, built once (38,863 entries). */
export function getAllQuestionEntries(): QuestionEntry[] {
  if (!allEntriesCache) {
    const out: QuestionEntry[] = [];
    for (const topic of bankTopics) {
      for (const ch of topic.chapters) {
        for (let i = 0; i < ch.questions.length; i++) {
          out.push({ question: ch.questions[i], qid: makeQid(topic.id, ch.id, i) });
        }
      }
    }
    allEntriesCache = out;
  }
  return allEntriesCache;
}

/** Every question in the bank (38,863), flattened once. Used by the daily quiz. */
export function getAllQuestions(): Question[] {
  if (!allQuestionsCache) {
    allQuestionsCache = getAllQuestionEntries().map(e => e.question);
  }
  return allQuestionsCache;
}

// ---------------------------------------------------------------------------
// Aptitude accessors
// ---------------------------------------------------------------------------

export function getAptitudeSubject(subjectId: string): AptitudeSubject | undefined {
  return DATA.aptitude.subjects.find(s => s.id === subjectId);
}

export function getAptitudeChapter(subjectId: string, chapterId: string): AptitudeChapter | undefined {
  return getAptitudeSubject(subjectId)?.chapters.find(c => c.id === chapterId);
}

export function getAptitudeType(subjectId: string, chapterId: string, typeId: string): AptitudeType | undefined {
  return getAptitudeChapter(subjectId, chapterId)?.types.find(t => t.id === typeId);
}

export function countAptitudeType(type: AptitudeType): number {
  let n = 0;
  for (const set of type.sets) n += set.questions.length;
  for (const level of type.levels) {
    for (const set of level.sets) n += set.questions.length;
  }
  return n;
}

export function countAptitudeChapter(chapter: AptitudeChapter): number {
  return chapter.types.reduce((sum, t) => sum + countAptitudeType(t), 0);
}

export function countAptitudeSubject(subject: AptitudeSubject): number {
  return subject.chapters.reduce((sum, ch) => sum + countAptitudeChapter(ch), 0);
}

// ---------------------------------------------------------------------------
// One-liner accessors
// ---------------------------------------------------------------------------

export function getOnelinerSubject(subjectId: string): OnelinerSubject | undefined {
  return DATA.oneliners.subjects.find(s => s.id === subjectId);
}

export function getOnelinerChapter(subjectId: string, chapterId: string): OnelinerChapter | undefined {
  return getOnelinerSubject(subjectId)?.chapters.find(c => c.id === chapterId);
}

// ---------------------------------------------------------------------------
// PYQ accessors
// ---------------------------------------------------------------------------

export function getPYQExam(examId: string): PYQExam | undefined {
  return DATA.pyq.exams.find(e => e.id === examId);
}

/** Set indices of one exam in one section, in manifest order (deduped). */
export function getPyqExamSetIndices(examId: string, sectionId: string): number[] {
  const sec = DATA.pyq.sections.find(s => s.id === sectionId);
  if (!sec) return [];
  const out: number[] = [];
  for (const topic of sec.topics) {
    if (topic.exams.includes(examId)) {
      for (const idx of topic.setIdx) {
        if (typeof idx === 'number' && idx >= 0 && idx < DATA.pyq.sets.length && !out.includes(idx)) {
          out.push(idx);
        }
      }
    }
  }
  return out;
}

export interface PYQSectionSets {
  id: string;
  name: string;
  emoji?: string;
  setIndices: number[];
}

/** Sections that have sets for this exam, with their ordered set indices. */
export function getPyqExamSections(examId: string): PYQSectionSets[] {
  const out: PYQSectionSets[] = [];
  for (const sec of DATA.pyq.sections) {
    const indices = getPyqExamSetIndices(examId, sec.id);
    if (indices.length > 0) out.push({ id: sec.id, name: sec.name, emoji: sec.emoji, setIndices: indices });
  }
  return out;
}

export interface PYQPaperSection {
  id: string;
  name: string;
  questions: Question[];
}

export interface PYQPaper {
  index: number;
  sections: PYQPaperSection[];
  totalQuestions: number;
}

function getPyqSetQuestions(setIndex: number): Question[] {
  return DATA.pyq.sets[setIndex]?.questions ?? [];
}

/** Number of full papers: same set number from every section that has sets. */
export function getPyqPaperCount(examId: string): number {
  const sections = getPyqExamSections(examId);
  if (sections.length === 0) return 0;
  return Math.min(...sections.map(s => s.setIndices.length));
}

/** Per-paper meta for the paper picker. */
export function getPyqPaperMetas(examId: string): { index: number; sectionCount: number; questionCount: number }[] {
  const sections = getPyqExamSections(examId);
  const count = sections.length === 0 ? 0 : Math.min(...sections.map(s => s.setIndices.length));
  const out: { index: number; sectionCount: number; questionCount: number }[] = [];
  for (let n = 0; n < count; n++) {
    const questionCount = sections.reduce((sum, s) => sum + getPyqSetQuestions(s.setIndices[n]).length, 0);
    out.push({ index: n, sectionCount: sections.length, questionCount });
  }
  return out;
}

/** Paper n = the n-th set from every section that has one. */
export function getPyqPaper(examId: string, paperIndex: number): PYQPaper | null {
  const count = getPyqPaperCount(examId);
  if (paperIndex < 0 || paperIndex >= count) return null;
  const sections: PYQPaperSection[] = getPyqExamSections(examId).map(s => ({
    id: s.id,
    name: s.name,
    questions: getPyqSetQuestions(s.setIndices[paperIndex]),
  }));
  return {
    index: paperIndex,
    sections,
    totalQuestions: sections.reduce((sum, s) => sum + s.questions.length, 0),
  };
}

export interface PYQSubjectTopic {
  id: string;
  name: string;
  sets: { setIndex: number; questionCount: number }[];
}

export interface PYQSubjectGroup {
  id: string;
  name: string;
  topics: PYQSubjectTopic[];
}

/** Subject-wise view: sections -> manifest topics for this exam -> their sets. */
export function getPyqSubjectWise(examId: string): PYQSubjectGroup[] {
  const groups: PYQSubjectGroup[] = [];
  for (const sec of DATA.pyq.sections) {
    const topics: PYQSubjectTopic[] = [];
    for (const topic of sec.topics) {
      if (!topic.exams.includes(examId)) continue;
      const sets = topic.setIdx
        .filter(i => i >= 0 && i < DATA.pyq.sets.length)
        .map(i => ({ setIndex: i, questionCount: getPyqSetQuestions(i).length }));
      if (sets.length > 0) topics.push({ id: topic.id, name: topic.name, sets });
    }
    if (topics.length > 0) groups.push({ id: sec.id, name: sec.name, topics });
  }
  return groups;
}
