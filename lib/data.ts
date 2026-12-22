import type { SQLiteDatabase } from 'expo-sqlite';

export interface Question {
  q: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  explain: string;
  passage?: string | null;
  passageGroup?: string | null;
  /** Optional bank qid (`topicId|chapterId|qIndex`) attached to mock pool questions for SRS review. */
  qid?: string;
}

interface RawQuestionRow {
  q: string;
  options_json: string;
  answer: number;
  explain: string;
  passage: string | null;
  passage_group: string | null;
}

function rowToQuestion(r: RawQuestionRow): Question {
  let opts: [string, string, string, string] = ['', '', '', ''];
  try {
    const parsed = JSON.parse(r.options_json);
    if (Array.isArray(parsed)) {
      opts = [
        String(parsed[0] ?? ''),
        String(parsed[1] ?? ''),
        String(parsed[2] ?? ''),
        String(parsed[3] ?? ''),
      ];
    }
  } catch {
    // Keep empty options fallback
  }
  const ans = r.answer === 1 || r.answer === 2 || r.answer === 3 ? r.answer : 0;
  return {
    q: r.q ?? '',
    options: opts,
    answer: ans,
    explain: r.explain ?? '',
    passage: r.passage ?? null,
    passageGroup: r.passage_group ?? null,
  };
}

// ---------------------------------------------------------------------------
// Question bank (GK + English)
// ---------------------------------------------------------------------------

export interface Chapter {
  id: string;
  name: string;
  questionCount: number;
  questions: Question[];
}

export interface Topic {
  id: string;
  key: string;
  name: string;
  blurb?: string;
  grad?: string[];
  folder?: string;
  chapters: Chapter[];
  questionCount: number;
}

export interface BankData {
  meta: { generated?: string; source?: string; exam?: string };
  topics: Topic[];
}

// ---------------------------------------------------------------------------
// Aptitude (Quant + Reasoning)
// ---------------------------------------------------------------------------

export interface AptitudeSet {
  id: string;
  name: string;
  tier: number;
  questionCount: number;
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
  questionCount: number;
  sets: AptitudeSet[];
  levels: AptitudeLevel[];
}

export interface AptitudeChapter {
  id: string;
  name: string;
  emoji?: string;
  questionCount: number;
  types: AptitudeType[];
}

export interface AptitudeSubject {
  id: string;
  name: string;
  icon?: string;
  chapters: AptitudeChapter[];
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
  itemCount: number;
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
  questionCount: number;
  questions: Question[];
}

// ---------------------------------------------------------------------------
// SQLite-backed lazy state & caches
// ---------------------------------------------------------------------------

let activeDb: SQLiteDatabase | null = null;
const bankChapterPkMap = new Map<string, number>();
const bankChapterCache = new Map<number, Question[]>();
const aptSetCache = new Map<number, Question[]>();
const onelinerCache = new Map<number, [string, string][]>();
const pyqSetCache = new Map<number, Question[]>();
const poolIdCache = new Map<string, number[]>();
let searchFtsAvailable: boolean | null = null;

const MAX_BANK_CH_CACHE = 40;
const MAX_APT_SET_CACHE = 60;
const MAX_ONELINER_CACHE = 40;
const MAX_PYQ_SET_CACHE = 30;

function getLru<K, V>(map: Map<K, V>, key: K): V | undefined {
  const val = map.get(key);
  if (val !== undefined) {
    map.delete(key);
    map.set(key, val);
  }
  return val;
}

function setLru<K, V>(map: Map<K, V>, key: K, val: V, limit: number): void {
  if (map.has(key)) map.delete(key);
  map.set(key, val);
  while (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export const DATA: {
  bank: BankData;
  aptitude: { subjects: AptitudeSubject[] };
  oneliners: { subjects: OnelinerSubject[] };
  pyq: { exams: PYQExam[]; sections: PYQSection[]; sets: PYQSet[] };
} = {
  bank: { meta: {}, topics: [] },
  aptitude: { subjects: [] },
  oneliners: { subjects: [] },
  pyq: { exams: [], sections: [], sets: [] },
};

function requireDb(): SQLiteDatabase {
  if (!activeDb) {
    throw new Error('Content database accessed before initialization');
  }
  return activeDb;
}

function loadBankChapterQuestions(chapterPk: number): Question[] {
  const cached = getLru(bankChapterCache, chapterPk);
  if (cached) return cached;
  const rows = requireDb().getAllSync<RawQuestionRow>(
    'SELECT q, options_json, answer, explain, passage, passage_group FROM bank_questions WHERE chapter_pk = ? ORDER BY q_idx',
    [chapterPk]
  );
  const parsed = rows.map(rowToQuestion);
  setLru(bankChapterCache, chapterPk, parsed, MAX_BANK_CH_CACHE);
  return parsed;
}

function loadAptitudeSetQuestions(setPk: number): Question[] {
  const cached = getLru(aptSetCache, setPk);
  if (cached) return cached;
  const rows = requireDb().getAllSync<RawQuestionRow>(
    'SELECT q, options_json, answer, explain, passage, passage_group FROM aptitude_questions WHERE set_pk = ? ORDER BY q_idx',
    [setPk]
  );
  const parsed = rows.map(rowToQuestion);
  setLru(aptSetCache, setPk, parsed, MAX_APT_SET_CACHE);
  return parsed;
}

function loadOnelinerItems(chapterPk: number): [string, string][] {
  const cached = getLru(onelinerCache, chapterPk);
  if (cached) return cached;
  const rows = requireDb().getAllSync<{ q: string; a: string }>(
    'SELECT q, a FROM oneliner_items WHERE chapter_pk = ? ORDER BY item_idx',
    [chapterPk]
  );
  const parsed = rows.map(r => [r.q, r.a] as [string, string]);
  setLru(onelinerCache, chapterPk, parsed, MAX_ONELINER_CACHE);
  return parsed;
}

function loadPyqSetQuestions(setIdx: number): Question[] {
  const cached = getLru(pyqSetCache, setIdx);
  if (cached) return cached;
  const rows = requireDb().getAllSync<RawQuestionRow>(
    'SELECT q, options_json, answer, explain, passage, passage_group FROM pyq_questions WHERE set_idx = ? ORDER BY q_idx',
    [setIdx]
  );
  const parsed = rows.map(rowToQuestion);
  setLru(pyqSetCache, setIdx, parsed, MAX_PYQ_SET_CACHE);
  return parsed;
}

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function defineLazyProp<T extends object, K extends keyof T>(obj: T, key: K, loader: () => T[K]) {
  Object.defineProperty(obj, key, {
    enumerable: true,
    configurable: true,
    get: loader,
  });
}

/** Populate lightweight catalog metadata from the prebuilt SQLite database. */
export function initContentDb(db: SQLiteDatabase): void {
  activeDb = db;
  bankChapterPkMap.clear();
  bankChapterCache.clear();
  aptSetCache.clear();
  onelinerCache.clear();
  pyqSetCache.clear();
  poolIdCache.clear();
  searchFtsAvailable = null;

  // Meta
  const metaRow = db.getFirstSync<{ value: string }>(
    "SELECT value FROM meta WHERE key = 'bank_meta_json'"
  );
  DATA.bank.meta = parseJsonSafe(metaRow?.value, {});

  // 1. Bank topics & chapters
  const topicRows = db.getAllSync<{
    id: string;
    key: string;
    name: string;
    blurb: string | null;
    grad_json: string | null;
    folder: string | null;
  }>('SELECT id, key, name, blurb, grad_json, folder FROM bank_topics ORDER BY idx');

  const chRows = db.getAllSync<{
    rowid: number;
    topic_id: string;
    id: string;
    name: string;
    question_count: number;
  }>('SELECT rowid, topic_id, id, name, question_count FROM bank_chapters ORDER BY topic_id, idx');

  const chaptersByTopic = new Map<string, Chapter[]>();
  for (const r of chRows) {
    bankChapterPkMap.set(`${r.topic_id}|${r.id}`, r.rowid);
    const ch: Chapter = {
      id: r.id,
      name: r.name,
      questionCount: r.question_count,
      questions: [],
    };
    defineLazyProp(ch, 'questions', () => loadBankChapterQuestions(r.rowid));
    const list = chaptersByTopic.get(r.topic_id);
    if (list) list.push(ch);
    else chaptersByTopic.set(r.topic_id, [ch]);
  }

  DATA.bank.topics = topicRows.map(r => {
    const chapters = chaptersByTopic.get(r.id) ?? [];
    return {
      id: r.id,
      key: r.key,
      name: r.name,
      blurb: r.blurb ?? undefined,
      grad: parseJsonSafe<string[] | undefined>(r.grad_json, undefined),
      folder: r.folder ?? undefined,
      chapters,
      questionCount: chapters.reduce((s, c) => s + c.questionCount, 0),
    };
  });

  // 2. Aptitude subjects -> chapters -> types -> sets/levels
  const aptSubRows = db.getAllSync<{ id: string; name: string; icon: string | null }>(
    'SELECT id, name, icon FROM aptitude_subjects ORDER BY idx'
  );
  const aptChRows = db.getAllSync<{
    subject_id: string;
    id: string;
    name: string;
    emoji: string | null;
    question_count: number;
  }>('SELECT subject_id, id, name, emoji, question_count FROM aptitude_chapters ORDER BY subject_id, idx');
  const aptTypeRows = db.getAllSync<{
    pk: number;
    subject_id: string;
    chapter_id: string;
    id: string;
    name: string;
    question_count: number;
  }>('SELECT pk, subject_id, chapter_id, id, name, question_count FROM aptitude_types ORDER BY subject_id, chapter_id, idx');
  const aptSetRows = db.getAllSync<{
    pk: number;
    type_pk: number;
    level_idx: number;
    level_id: string;
    level_name: string;
    id: string;
    name: string;
    tier: number;
    question_count: number;
  }>('SELECT pk, type_pk, level_idx, level_id, level_name, id, name, tier, question_count FROM aptitude_sets ORDER BY type_pk, level_idx, idx');

  const setsByType = new Map<number, { direct: AptitudeSet[]; levels: AptitudeLevel[] }>();
  for (const r of aptSetRows) {
    let bucket = setsByType.get(r.type_pk);
    if (!bucket) {
      bucket = { direct: [], levels: [] };
      setsByType.set(r.type_pk, bucket);
    }
    const setObj: AptitudeSet = {
      id: r.id,
      name: r.name,
      tier: r.tier,
      questionCount: r.question_count,
      questions: [],
    };
    defineLazyProp(setObj, 'questions', () => loadAptitudeSetQuestions(r.pk));

    if (r.level_idx < 0) {
      bucket.direct.push(setObj);
    } else {
      let lv = bucket.levels.find(l => l.id === r.level_id);
      if (!lv) {
        lv = { id: r.level_id, name: r.level_name, sets: [] };
        bucket.levels.push(lv);
      }
      lv.sets.push(setObj);
    }
  }

  const typesByChapter = new Map<string, AptitudeType[]>();
  for (const r of aptTypeRows) {
    const key = `${r.subject_id}|${r.chapter_id}`;
    const bucket = setsByType.get(r.pk) ?? { direct: [], levels: [] };
    const tp: AptitudeType = {
      id: r.id,
      name: r.name,
      questionCount: r.question_count,
      sets: bucket.direct,
      levels: bucket.levels,
    };
    const list = typesByChapter.get(key);
    if (list) list.push(tp);
    else typesByChapter.set(key, [tp]);
  }

  const chaptersBySub = new Map<string, AptitudeChapter[]>();
  for (const r of aptChRows) {
    const ch: AptitudeChapter = {
      id: r.id,
      name: r.name,
      emoji: r.emoji ?? undefined,
      questionCount: r.question_count,
      types: typesByChapter.get(`${r.subject_id}|${r.id}`) ?? [],
    };
    const list = chaptersBySub.get(r.subject_id);
    if (list) list.push(ch);
    else chaptersBySub.set(r.subject_id, [ch]);
  }

  DATA.aptitude.subjects = aptSubRows.map(r => ({
    id: r.id,
    name: r.name,
    icon: r.icon ?? undefined,
    chapters: chaptersBySub.get(r.id) ?? [],
  }));

  // 3. One-liners
  const olSubRows = db.getAllSync<{
    id: string;
    title: string;
    subtitle: string | null;
    icon: string | null;
    grad_json: string | null;
  }>('SELECT id, title, subtitle, icon, grad_json FROM oneliner_subjects ORDER BY idx');
  const olChRows = db.getAllSync<{
    pk: number;
    subject_id: string;
    id: string;
    title: string;
    item_count: number;
  }>('SELECT pk, subject_id, id, title, item_count FROM oneliner_chapters ORDER BY subject_id, idx');

  const olChBySub = new Map<string, OnelinerChapter[]>();
  for (const r of olChRows) {
    const ch: OnelinerChapter = {
      id: r.id,
      title: r.title,
      itemCount: r.item_count,
      items: [],
    };
    defineLazyProp(ch, 'items', () => loadOnelinerItems(r.pk));
    const list = olChBySub.get(r.subject_id);
    if (list) list.push(ch);
    else olChBySub.set(r.subject_id, [ch]);
  }

  DATA.oneliners.subjects = olSubRows.map(r => ({
    id: r.id,
    title: r.title,
    subtitle: r.subtitle ?? undefined,
    icon: r.icon ?? undefined,
    grad: parseJsonSafe<string[] | undefined>(r.grad_json, undefined),
    chapters: olChBySub.get(r.id) ?? [],
  }));

  // 4. PYQ
  const pyqExamRows = db.getAllSync<{
    id: string;
    name: string;
    emoji: string | null;
    category: string | null;
    paper_type: string | null;
    sets_declared: number;
  }>('SELECT id, name, emoji, category, paper_type, sets_declared FROM pyq_exams ORDER BY idx');
  const pyqSecRows = db.getAllSync<{ id: string; name: string; emoji: string | null }>(
    'SELECT id, name, emoji FROM pyq_sections ORDER BY idx'
  );
  const pyqTopicRows = db.getAllSync<{
    section_id: string;
    id: string;
    name: string;
    exams_json: string;
    set_idx_json: string;
  }>('SELECT section_id, id, name, exams_json, set_idx_json FROM pyq_topics ORDER BY section_id, idx');
  const pyqSetRows = db.getAllSync<{ set_idx: number; file: string; question_count: number }>(
    'SELECT set_idx, file, question_count FROM pyq_sets ORDER BY set_idx'
  );

  const topicsBySec = new Map<string, PYQTopic[]>();
  for (const r of pyqTopicRows) {
    const tp: PYQTopic = {
      id: r.id,
      name: r.name,
      exams: parseJsonSafe<string[]>(r.exams_json, []),
      setIdx: parseJsonSafe<number[]>(r.set_idx_json, []),
    };
    const list = topicsBySec.get(r.section_id);
    if (list) list.push(tp);
    else topicsBySec.set(r.section_id, [tp]);
  }

  DATA.pyq.exams = pyqExamRows.map(r => ({
    id: r.id,
    name: r.name,
    emoji: r.emoji ?? undefined,
    category: r.category ?? undefined,
    paperType: r.paper_type ?? undefined,
    sets: r.sets_declared,
  }));

  DATA.pyq.sections = pyqSecRows.map(r => ({
    id: r.id,
    name: r.name,
    emoji: r.emoji ?? undefined,
    topics: topicsBySec.get(r.id) ?? [],
  }));

  DATA.pyq.sets = pyqSetRows.map(r => {
    const setObj: PYQSet = {
      file: r.file,
      questionCount: r.question_count,
      questions: [],
    };
    defineLazyProp(setObj, 'questions', () => loadPyqSetQuestions(r.set_idx));
    return setObj;
  });
}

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

export function getChapterQuestionCount(chapter: Chapter): number {
  return chapter.questionCount ?? chapter.questions.length;
}

export function getTopicQuestionCount(topic: Topic): number {
  if (typeof topic.questionCount === 'number' && topic.questionCount >= 0) {
    return topic.questionCount;
  }
  return topic.chapters.reduce((sum, ch) => sum + getChapterQuestionCount(ch), 0);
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
  if (!topic || !chapter) return null;

  const chPk = bankChapterPkMap.get(`${parsed.topicId}|${parsed.chapterId}`);
  if (chPk !== undefined && activeDb) {
    const cached = bankChapterCache.get(chPk);
    if (cached) {
      const q = cached[parsed.qIndex];
      return q ? { qid, question: q, topic, chapter, qIndex: parsed.qIndex } : null;
    }
    const row = activeDb.getFirstSync<RawQuestionRow>(
      'SELECT q, options_json, answer, explain, passage, passage_group FROM bank_questions WHERE chapter_pk = ? AND q_idx = ? LIMIT 1',
      [chPk, parsed.qIndex]
    );
    if (!row) return null;
    return { qid, question: rowToQuestion(row), topic, chapter, qIndex: parsed.qIndex };
  }

  const question = chapter.questions[parsed.qIndex];
  if (!question) return null;
  return { qid, question, topic, chapter, qIndex: parsed.qIndex };
}

/**
 * Resolve many qids at once, grouped by chapter: at most one SQLite query per
 * chapter (or a chapter-LRU hit) instead of one query per qid.
 */
export function getQuestionsByQids(qids: string[]): Map<string, ResolvedQuestion> {
  const out = new Map<string, ResolvedQuestion>();
  if (qids.length === 0) return out;

  const seen = new Set<string>();
  const groups = new Map<
    string,
    { chPk: number; topic: Topic; chapter: Chapter; items: { qid: string; qIndex: number }[] }
  >();
  for (const qid of qids) {
    if (seen.has(qid)) continue;
    seen.add(qid);
    const parsed = parseQid(qid);
    if (!parsed) continue;
    const topic = getTopic(parsed.topicId);
    const chapter = topic?.chapters.find(c => c.id === parsed.chapterId);
    if (!topic || !chapter) continue;
    const chKey = `${parsed.topicId}|${parsed.chapterId}`;
    const chPk = bankChapterPkMap.get(chKey);
    if (chPk === undefined || !activeDb) {
      const question = chapter.questions[parsed.qIndex];
      if (question) {
        out.set(qid, { qid, question, topic, chapter, qIndex: parsed.qIndex });
      }
      continue;
    }
    let group = groups.get(chKey);
    if (!group) {
      group = { chPk, topic, chapter, items: [] };
      groups.set(chKey, group);
    }
    group.items.push({ qid, qIndex: parsed.qIndex });
  }

  for (const group of groups.values()) {
    const cached = getLru(bankChapterCache, group.chPk);
    if (cached) {
      for (const item of group.items) {
        const question = cached[item.qIndex];
        if (question) {
          out.set(item.qid, {
            qid: item.qid,
            question,
            topic: group.topic,
            chapter: group.chapter,
            qIndex: item.qIndex,
          });
        }
      }
      continue;
    }

    const indices = Array.from(new Set(group.items.map(i => i.qIndex)));
    const placeholders = indices.map(() => '?').join(',');
    const rows = requireDb().getAllSync<RawQuestionRow & { q_idx: number }>(
      `SELECT q_idx, q, options_json, answer, explain, passage, passage_group FROM bank_questions WHERE chapter_pk = ? AND q_idx IN (${placeholders})`,
      [group.chPk, ...indices]
    );
    const byIndex = new Map<number, Question>();
    for (const row of rows) byIndex.set(row.q_idx, rowToQuestion(row));
    for (const item of group.items) {
      const question = byIndex.get(item.qIndex);
      if (question) {
        out.set(item.qid, {
          qid: item.qid,
          question,
          topic: group.topic,
          chapter: group.chapter,
          qIndex: item.qIndex,
        });
      }
    }
  }

  return out;
}

export interface QuestionEntry {
  question: Question;
  qid: string;
}

interface BankJoinedRow extends RawQuestionRow {
  topic_id: string;
  chapter_id: string;
  q_idx: number;
}

export function getAllQuestionEntries(): QuestionEntry[] {
  const rows = requireDb().getAllSync<BankJoinedRow>(
    `SELECT c.topic_id, c.id AS chapter_id, q.q_idx, q.q, q.options_json, q.answer, q.explain, q.passage, q.passage_group
     FROM bank_questions q
     JOIN bank_chapters c ON c.rowid = q.chapter_pk
     ORDER BY q.id`
  );
  return rows.map(r => ({
    qid: makeQid(r.topic_id, r.chapter_id, r.q_idx),
    question: rowToQuestion(r),
  }));
}

export function getAllQuestions(): Question[] {
  return getAllQuestionEntries().map(e => e.question);
}

/** Total bank questions (optionally excluding English for Railway-only prep). */
export function countBankQuestions(excludeEnglish = false): number {
  const db = requireDb();
  const row = excludeEnglish
    ? db.getFirstSync<{ cnt: number }>(
        "SELECT COALESCE(SUM(question_count), 0) AS cnt FROM bank_chapters WHERE topic_id != 'english'"
      )
    : db.getFirstSync<{ cnt: number }>('SELECT COALESCE(SUM(question_count), 0) AS cnt FROM bank_chapters');
  return row?.cnt ?? 0;
}

function getPoolIds(key: string, sql: string): number[] {
  const cached = poolIdCache.get(key);
  if (cached) return cached;
  const rows = requireDb().getAllSync<{ id: number }>(sql);
  const ids = rows.map(r => r.id);
  poolIdCache.set(key, ids);
  return ids;
}

/** Pick specific questions by 0-based offset via cached PKs + single indexed IN query. */
export function pickBankEntriesAtOffsets(offsets: number[], excludeEnglish = false): QuestionEntry[] {
  if (offsets.length === 0) return [];
  const db = requireDb();
  const poolKey = excludeEnglish ? 'bank_no_eng' : 'bank_all';
  const idsSql = excludeEnglish
    ? `SELECT q.id FROM bank_questions q JOIN bank_chapters c ON c.rowid = q.chapter_pk WHERE c.topic_id != 'english' ORDER BY q.id`
    : `SELECT id FROM bank_questions ORDER BY id`;
  const allIds = getPoolIds(poolKey, idsSql);
  if (allIds.length === 0) return [];

  const targetIds: number[] = [];
  for (const offset of offsets) {
    if (offset >= 0 && offset < allIds.length) {
      targetIds.push(allIds[offset]);
    }
  }
  if (targetIds.length === 0) return [];

  const uniqueIds = Array.from(new Set(targetIds));
  const placeholders = uniqueIds.map(() => '?').join(',');
  const rows = db.getAllSync<BankJoinedRow & { id: number }>(
    `SELECT q.id, c.topic_id, c.id AS chapter_id, q.q_idx, q.q, q.options_json, q.answer, q.explain, q.passage, q.passage_group
     FROM bank_questions q
     JOIN bank_chapters c ON c.rowid = q.chapter_pk
     WHERE q.id IN (${placeholders})`,
    uniqueIds
  );
  const byId = new Map<number, QuestionEntry>();
  for (const r of rows) {
    byId.set(r.id, {
      qid: makeQid(r.topic_id, r.chapter_id, r.q_idx),
      question: rowToQuestion(r),
    });
  }
  const out: QuestionEntry[] = [];
  for (const id of targetIds) {
    const entry = byId.get(id);
    if (entry) out.push(entry);
  }
  return out;
}

/** Pick strided questions for mock generation via cached PKs + single indexed IN query. */
export function pickMockPoolQuestions(
  poolKind: 'ga' | 'english' | 'apt_quant' | 'apt_reasoning',
  count: number,
  startOffset: number
): Question[] {
  if (count <= 0) return [];
  const db = requireDb();

  let idsSql = '';
  let table: 'bank_questions' | 'aptitude_questions' = 'bank_questions';
  if (poolKind === 'ga') {
    idsSql = `SELECT q.id FROM bank_questions q JOIN bank_chapters c ON c.rowid = q.chapter_pk WHERE c.topic_id != 'english' ORDER BY q.id`;
  } else if (poolKind === 'english') {
    idsSql = `SELECT q.id FROM bank_questions q JOIN bank_chapters c ON c.rowid = q.chapter_pk WHERE c.topic_id = 'english' ORDER BY q.id`;
  } else if (poolKind === 'apt_quant') {
    table = 'aptitude_questions';
    idsSql = `SELECT id FROM aptitude_questions WHERE subject_id = 'quant' ORDER BY id`;
  } else {
    table = 'aptitude_questions';
    idsSql = `SELECT id FROM aptitude_questions WHERE subject_id = 'reasoning' ORDER BY id`;
  }

  const allIds = getPoolIds(`mock_${poolKind}`, idsSql);
  const total = allIds.length;
  if (total === 0) return [];

  const step = Math.max(1, Math.floor(total / count));
  const take = Math.min(count, total);
  const targetIds: number[] = [];
  for (let i = 0; i < take; i++) {
    const off = (((startOffset + i * step) % total) + total) % total;
    targetIds.push(allIds[off]);
  }
  const uniqueIds = Array.from(new Set(targetIds));
  const placeholders = uniqueIds.map(() => '?').join(',');
  const selectSql =
    table === 'bank_questions'
      ? `SELECT q.id, c.topic_id, c.id AS chapter_id, q.q_idx, q.q, q.options_json, q.answer, q.explain, q.passage, q.passage_group
         FROM bank_questions q
         JOIN bank_chapters c ON c.rowid = q.chapter_pk
         WHERE q.id IN (${placeholders})`
      : `SELECT id, q, options_json, answer, explain, passage, passage_group FROM ${table} WHERE id IN (${placeholders})`;
  const rows = db.getAllSync<
    RawQuestionRow & { id: number; topic_id?: string; chapter_id?: string; q_idx?: number }
  >(selectSql, uniqueIds);
  const byId = new Map<number, Question>();
  for (const r of rows) {
    const q = rowToQuestion(r);
    if (table === 'bank_questions' && r.topic_id && r.chapter_id && typeof r.q_idx === 'number') {
      q.qid = makeQid(r.topic_id, r.chapter_id, r.q_idx);
    }
    byId.set(r.id, q);
  }
  const out: Question[] = [];
  for (const id of targetIds) {
    const q = byId.get(id);
    if (q) out.push(q);
  }
  return out;
}

/** True when the bundled DB has the FTS5 search index (older DBs fall back to LIKE). */
function hasSearchFts(): boolean {
  if (searchFtsAvailable !== null) return searchFtsAvailable;
  try {
    const db = requireDb();
    const row = db.getFirstSync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'oneliner_fts' LIMIT 1"
    );
    if (!row) {
      searchFtsAvailable = false;
      return false;
    }
    // Probe the virtual table so a SQLite build without FTS5 falls back too.
    db.getAllSync('SELECT rowid FROM oneliner_fts LIMIT 1');
    searchFtsAvailable = true;
  } catch {
    searchFtsAvailable = false;
  }
  return searchFtsAvailable;
}

const FTS_QUERY_RE =
  /^[A-Za-z0-9\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F\s]+$/;

/**
 * FTS5 MATCH query for simple word/phrase searches (prefix match on the last
 * word). Returns null for short or punctuation-heavy input so those keep the
 * exact LIKE substring behaviour.
 */
function ftsMatchQuery(clean: string): string | null {
  if (clean.length < 3 || !FTS_QUERY_RE.test(clean)) return null;
  return `"${clean.replace(/"/g, '""')}"*`;
}

/** Fast search for questions: FTS5 prefix index with a LIKE fallback for substring hits. */
export function searchBankQuestions(
  query: string,
  options: { excludeEnglish?: boolean; limit?: number } = {}
): QuestionEntry[] {
  const { excludeEnglish = false, limit = 25 } = options;
  const clean = query.trim();
  const match = hasSearchFts() ? ftsMatchQuery(clean) : null;
  if (match) {
    try {
      const rows = requireDb().getAllSync<BankJoinedRow>(
        excludeEnglish
          ? `SELECT c.topic_id, c.id AS chapter_id, q.q_idx, q.q, q.options_json, q.answer, q.explain, q.passage, q.passage_group
             FROM bank_q_fts
             JOIN bank_questions q ON q.id = bank_q_fts.rowid
             JOIN bank_chapters c ON c.rowid = q.chapter_pk
             WHERE bank_q_fts MATCH ? AND c.topic_id != 'english'
             LIMIT ?`
          : `SELECT c.topic_id, c.id AS chapter_id, q.q_idx, q.q, q.options_json, q.answer, q.explain, q.passage, q.passage_group
             FROM bank_q_fts
             JOIN bank_questions q ON q.id = bank_q_fts.rowid
             JOIN bank_chapters c ON c.rowid = q.chapter_pk
             WHERE bank_q_fts MATCH ?
             LIMIT ?`,
        [match, limit]
      );
      if (rows.length > 0) {
        return rows.map(r => ({
          qid: makeQid(r.topic_id, r.chapter_id, r.q_idx),
          question: rowToQuestion(r),
        }));
      }
    } catch {
      searchFtsAvailable = false;
    }
  }
  const pattern = `%${clean}%`;
  const rows = requireDb().getAllSync<BankJoinedRow>(
    excludeEnglish
      ? `SELECT c.topic_id, c.id AS chapter_id, q.q_idx, q.q, q.options_json, q.answer, q.explain, q.passage, q.passage_group
         FROM bank_questions q
         JOIN bank_chapters c ON c.rowid = q.chapter_pk
         WHERE c.topic_id != 'english' AND q.q LIKE ?
         LIMIT ?`
      : `SELECT c.topic_id, c.id AS chapter_id, q.q_idx, q.q, q.options_json, q.answer, q.explain, q.passage, q.passage_group
         FROM bank_questions q
         JOIN bank_chapters c ON c.rowid = q.chapter_pk
         WHERE q.q LIKE ?
         LIMIT ?`,
    [pattern, limit]
  );
  return rows.map(r => ({
    qid: makeQid(r.topic_id, r.chapter_id, r.q_idx),
    question: rowToQuestion(r),
  }));
}

export interface OneLinerSearchHit {
  subjectId: string;
  chapterId: string;
  chapterTitle: string;
  q: string;
  a: string;
  idx: number;
}

/** Fast search across one-liner facts: FTS5 prefix index with a LIKE fallback. */
export function searchOneLinerItems(query: string, limit = 25): OneLinerSearchHit[] {
  const clean = query.trim();
  const match = hasSearchFts() ? ftsMatchQuery(clean) : null;
  if (match) {
    try {
      const rows = requireDb().getAllSync<OneLinerSearchHit>(
        `SELECT c.subject_id AS subjectId, c.id AS chapterId, c.title AS chapterTitle, i.q, i.a, i.item_idx AS idx
         FROM oneliner_fts
         JOIN oneliner_items i ON i.id = oneliner_fts.rowid
         JOIN oneliner_chapters c ON c.pk = i.chapter_pk
         WHERE oneliner_fts MATCH ?
         LIMIT ?`,
        [match, limit]
      );
      if (rows.length > 0) return rows;
    } catch {
      searchFtsAvailable = false;
    }
  }
  const pattern = `%${clean}%`;
  return requireDb().getAllSync<OneLinerSearchHit>(
    `SELECT c.subject_id AS subjectId, c.id AS chapterId, c.title AS chapterTitle, i.q, i.a, i.item_idx AS idx
     FROM oneliner_items i
     JOIN oneliner_chapters c ON c.pk = i.chapter_pk
     WHERE i.q LIKE ? OR i.a LIKE ?
     LIMIT ?`,
    [pattern, pattern, limit]
  );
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
  if (typeof type.questionCount === 'number' && type.questionCount >= 0) {
    return type.questionCount;
  }
  let n = 0;
  for (const set of type.sets) n += set.questionCount ?? set.questions.length;
  for (const level of type.levels) {
    for (const set of level.sets) n += set.questionCount ?? set.questions.length;
  }
  return n;
}

export function countAptitudeChapter(chapter: AptitudeChapter): number {
  if (typeof chapter.questionCount === 'number' && chapter.questionCount >= 0) {
    return chapter.questionCount;
  }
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

function getPyqSetQuestionCount(setIndex: number): number {
  const s = DATA.pyq.sets[setIndex];
  if (!s) return 0;
  return typeof s.questionCount === 'number' ? s.questionCount : s.questions.length;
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

/** Questions per section that a full paper should follow. */
export interface PyqPaperScheme {
  perSection: Record<string, number>;
}

/** Official Tier-1 / CBT-1 question counts for the exams whose papers are bundled. */
const PYQ_PAPER_SCHEMES: Record<string, PyqPaperScheme> = {
  ssc_cgl: { perSection: { quant: 25, reasoning: 25, english: 25, ga: 25 } },
  ssc_chsl: { perSection: { quant: 25, reasoning: 25, english: 25, ga: 25 } },
  rrb_ntpc: { perSection: { quant: 30, reasoning: 30, ga: 40 } },
};

/**
 * Compose one section of a full paper to `target` questions by walking its
 * sets from `paperIndex` (wrapping once), deduping by question text.
 */
function composeSectionQuestions(
  setIndices: number[],
  paperIndex: number,
  target: number
): Question[] {
  if (setIndices.length === 0) return [];
  const out: Question[] = [];
  const seen = new Set<string>();
  const limit = target > 0 ? target : Infinity;
  for (let i = 0; i < setIndices.length * 2 && out.length < limit; i++) {
    const setIdx = setIndices[(paperIndex + i) % setIndices.length];
    for (const q of getPyqSetQuestions(setIdx)) {
      if (out.length >= limit) break;
      if (seen.has(q.q)) continue;
      seen.add(q.q);
      out.push(q);
    }
  }
  return out;
}

/** Set-count-based estimate for the paper picker (no question loading). */
function composeSectionCount(setIndices: number[], paperIndex: number, target: number): number {
  let sum = 0;
  for (let i = 0; i < setIndices.length && sum < target; i++) {
    sum += getPyqSetQuestionCount(setIndices[(paperIndex + i) % setIndices.length]);
  }
  return target > 0 ? Math.min(target, sum) : sum;
}

/** Flat list of every aptitude set of a subject, in pool order (metadata only, loads no questions). */
function aptitudePoolSets(subjectId: string): AptitudeSet[] {
  const subject = DATA.aptitude.subjects.find(s => s.id === subjectId);
  const sets: AptitudeSet[] = [];
  if (subject) {
    for (const ch of subject.chapters) {
      for (const ty of ch.types) {
        for (const set of ty.sets) sets.push(set);
        for (const lv of ty.levels) for (const set of lv.sets) sets.push(set);
      }
    }
  }
  return sets;
}

function aptitudeSetCount(set: AptitudeSet): number {
  return typeof set.questionCount === 'number' && set.questionCount >= 0
    ? set.questionCount
    : set.questions.length;
}

/** Total questions in an aptitude subject's pool, from set metadata only. */
function aptitudePoolLength(subjectId: string): number {
  let total = 0;
  for (const set of aptitudePoolSets(subjectId)) total += aptitudeSetCount(set);
  return total;
}

/**
 * Pick `target` questions starting at `offset` in the subject's pool (wrapping
 * around, deduped by question text). Walks set metadata first and only loads
 * the few sets the slice actually touches — never builds the full pool.
 */
function aptitudeSectionQuestions(subjectId: string, target: number, offset: number): Question[] {
  if (target <= 0) return [];
  const sets: AptitudeSet[] = [];
  const counts: number[] = [];
  let total = 0;
  for (const set of aptitudePoolSets(subjectId)) {
    const count = aptitudeSetCount(set);
    if (count <= 0) continue;
    sets.push(set);
    counts.push(count);
    total += count;
  }
  if (total === 0) return [];

  const startPos = ((offset % total) + total) % total;
  let setCursor = 0;
  let setStart = 0;
  while (setCursor < sets.length - 1 && setStart + counts[setCursor] <= startPos) {
    setStart += counts[setCursor];
    setCursor++;
  }

  const out: Question[] = [];
  const seen = new Set<string>();
  for (let step = 0; step < total * 2 && out.length < target; step++) {
    const pos = (startPos + step) % total;
    if (pos < setStart) {
      // Wrapped back to the start of the pool.
      setCursor = 0;
      setStart = 0;
    }
    while (setCursor < sets.length - 1 && pos >= setStart + counts[setCursor]) {
      setStart += counts[setCursor];
      setCursor++;
    }
    const q = sets[setCursor].questions[pos - setStart];
    if (!q || seen.has(q.q)) continue;
    seen.add(q.q);
    out.push(q);
  }
  return out;
}

/** Extra RRB sections the PYQ bank does not carry (Maths, Reasoning from aptitude). */
const RRB_EXTRA_SECTIONS: { id: string; name: string; subjectId: string }[] = [
  { id: 'quant', name: 'Mathematics', subjectId: 'quant' },
  { id: 'reasoning', name: 'General Intelligence & Reasoning', subjectId: 'reasoning' },
];

/** Per-paper meta for the paper picker. */
export function getPyqPaperMetas(examId: string): { index: number; sectionCount: number; questionCount: number }[] {
  const sections = getPyqExamSections(examId);
  const count = sections.length === 0 ? 0 : Math.min(...sections.map(s => s.setIndices.length));
  const scheme = PYQ_PAPER_SCHEMES[examId];
  const extras = examId === 'rrb_ntpc' && scheme ? RRB_EXTRA_SECTIONS.filter(e => !sections.some(s => s.id === e.id)) : [];
  // Extra-section question counts are constant across papers — compute once from metadata.
  const extraCounts = extras.map(e => Math.min(scheme?.perSection[e.id] ?? 0, aptitudePoolLength(e.subjectId)));
  const extraQuestionCount = extraCounts.reduce((sum, n) => sum + n, 0);
  const out: { index: number; sectionCount: number; questionCount: number }[] = [];
  for (let n = 0; n < count; n++) {
    const questionCount = sections.reduce((sum, s) => {
      const target = scheme ? (scheme.perSection[s.id] ?? 0) : 0;
      return (
        sum +
        (target > 0
          ? composeSectionCount(s.setIndices, n, target)
          : getPyqSetQuestionCount(s.setIndices[n]))
      );
    }, 0);
    out.push({
      index: n,
      sectionCount: sections.length + extras.length,
      questionCount: questionCount + extraQuestionCount,
    });
  }
  return out;
}

/** Paper n = the n-th set from every section, composed to the exam scheme. */
export function getPyqPaper(examId: string, paperIndex: number): PYQPaper | null {
  const count = getPyqPaperCount(examId);
  if (paperIndex < 0 || paperIndex >= count) return null;
  const scheme = PYQ_PAPER_SCHEMES[examId];
  const sections: PYQPaperSection[] = getPyqExamSections(examId).map(s => {
    const target = scheme ? (scheme.perSection[s.id] ?? 0) : 0;
    return {
      id: s.id,
      name: s.name,
      questions:
        target > 0
          ? composeSectionQuestions(s.setIndices, paperIndex, target)
          : getPyqSetQuestions(s.setIndices[paperIndex]),
    };
  });
  if (examId === 'rrb_ntpc' && scheme) {
    for (const e of RRB_EXTRA_SECTIONS) {
      if (sections.some(s => s.id === e.id)) continue;
      const target = scheme.perSection[e.id] ?? 0;
      sections.push({
        id: e.id,
        name: e.name,
        questions: aptitudeSectionQuestions(e.subjectId, target, paperIndex * target),
      });
    }
  }
  if (scheme) {
    // Section order follows the scheme's key order (RRB: Maths, Reasoning, GA).
    const order = Object.keys(scheme.perSection);
    sections.sort(
      (a, b) =>
        (order.indexOf(a.id) === -1 ? order.length : order.indexOf(a.id)) -
        (order.indexOf(b.id) === -1 ? order.length : order.indexOf(b.id))
    );
  }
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
        .map(i => ({ setIndex: i, questionCount: getPyqSetQuestionCount(i) }));
      if (sets.length > 0) topics.push({ id: topic.id, name: topic.name, sets });
    }
    if (topics.length > 0) groups.push({ id: sec.id, name: sec.name, topics });
  }
  return groups;
}
