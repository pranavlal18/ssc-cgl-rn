import { DATA, Chapter, Question, Topic, getChapter, getChapterQuestionCount, getTopic } from './data';

export type ExamWeight = 'very_high' | 'high' | 'medium' | 'low';

export type NoteBlock =
  | { type: 'section'; heading: string; body: string }
  | { type: 'key_facts'; heading: string; items: string[] }
  | { type: 'table'; heading: string; headers: [string, string]; rows: [string, string][] }
  | { type: 'callout'; kind: 'tip' | 'success'; title: string; body: string };

export interface MasterChapterMeta {
  topicId: string;
  chapterId: string;
  title: string;
  subtitle: string;
  examWeight: ExamWeight;
  readTimeMin: number;
  questionCount: number;
}

export interface MasterNote {
  topicId: string;
  chapterId: string;
  title: string;
  subtitle: string;
  examWeight: ExamWeight;
  readTimeMin: number;
  blocks: NoteBlock[];
}

export function examWeightLabel(weight: ExamWeight): string {
  switch (weight) {
    case 'very_high':
      return 'VERY HIGH';
    case 'high':
      return 'HIGH';
    case 'medium':
      return 'MEDIUM';
    default:
      return 'LOW';
  }
}

export function examWeightColor(weight: ExamWeight): string {
  switch (weight) {
    case 'very_high':
      return '#ef4444';
    case 'high':
      return '#f59e0b';
    case 'medium':
      return '#0ea5e9';
    default:
      return '#10b981';
  }
}

/** Topics that have notes: every bank topic with chapters that contain questions. */
export function getMasterSubjects(): Topic[] {
  return DATA.bank.topics.filter(t => t.chapters.some(ch => getChapterQuestionCount(ch) > 0));
}

function weightFor(count: number): ExamWeight {
  if (count >= 100) return 'very_high';
  if (count >= 60) return 'high';
  if (count >= 30) return 'medium';
  return 'low';
}

export function getMasterChapterMeta(topicId: string, chapterId: string): MasterChapterMeta | null {
  const chapter = getChapter(topicId, chapterId);
  if (!chapter) return null;
  const count = getChapterQuestionCount(chapter);
  return {
    topicId,
    chapterId,
    title: chapter.name,
    subtitle: `${count} questions with worked explanations`,
    examWeight: weightFor(count),
    readTimeMin: Math.min(20, Math.max(2, Math.ceil(count / 10))),
    questionCount: count,
  };
}

export function getMasterChapters(topicId: string): (MasterChapterMeta & { chapter: Chapter })[] {
  const topic = getTopic(topicId);
  if (!topic) return [];
  const out: (MasterChapterMeta & { chapter: Chapter })[] = [];
  for (const ch of topic.chapters) {
    const meta = getMasterChapterMeta(topicId, ch.id);
    if (meta && getChapterQuestionCount(ch) > 0) out.push({ ...meta, chapter: ch });
  }
  return out;
}

function cleanNoteLine(raw: string): string {
  let s = raw.trim();
  for (const prefix of ['•', '–', '-', '·']) {
    if (s.startsWith(prefix)) {
      s = s.slice(prefix.length).trim();
      break;
    }
  }
  s = s.replace(/\*\*/g, '').replace(/__/g, '').replace(/`/g, '');
  s = s.replace(/^💡+\s*/u, '');
  return s.trim();
}

function shorten(text: string, max: number): string {
  const chars = [...text];
  if (chars.length <= max) return text.replace(/\n/g, ' ');
  return chars.slice(0, max).join('') + '…';
}

function looksLikeExamFact(text: string): boolean {
  const l = text.toLowerCase();
  return [
    'first',
    'only',
    'largest',
    'oldest',
    'earliest',
    "world's",
    'highest',
    'longest',
    'smallest',
    'unique',
  ].some(w => l.includes(w));
}

export function getMasterNote(topicId: string, chapterId: string): MasterNote | null {
  const meta = getMasterChapterMeta(topicId, chapterId);
  const topic = getTopic(topicId);
  const chapter = getChapter(topicId, chapterId);
  if (!meta || !topic || !chapter || chapter.questions.length === 0) return null;

  const qs: Question[] = chapter.questions;
  const facts: string[] = [];
  const rows: [string, string][] = [];
  const traps: [string, string][] = [];
  const seenFacts = new Set<string>();
  const seenTraps = new Set<string>();
  let didYouKnow: string | null = null;

  const step = Math.max(1, Math.floor(qs.length / 10));
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i];
    if (i % step === 0 && rows.length < 10) {
      rows.push([shorten(q.q.trim(), 110), q.options[q.answer]]);
    }
    for (const raw of q.explain.split(/\r?\n/)) {
      const cleaned = cleanNoteLine(raw);
      if (!cleaned) continue;
      const trimmed = raw.trimStart();
      if (trimmed.startsWith('•')) {
        if (!cleaned.toLowerCase().startsWith('why not')) {
          if (!seenFacts.has(cleaned) && facts.length < 24) {
            seenFacts.add(cleaned);
            facts.push(cleaned);
          }
        }
      } else if (trimmed.startsWith('–') || trimmed.startsWith('-')) {
        const at = cleaned.indexOf(' = ');
        if (at > 0) {
          const option = cleaned.slice(0, at).trim();
          const why = cleaned.slice(at + 3).trim();
          if (option && !seenTraps.has(option) && traps.length < 10) {
            seenTraps.add(option);
            traps.push([option, why]);
          }
        }
      }
      if (didYouKnow === null && looksLikeExamFact(cleaned)) {
        didYouKnow = cleaned;
      }
    }
  }

  const blocks: NoteBlock[] = [];
  blocks.push({
    type: 'section',
    heading: 'Overview',
    body: `${meta.title} is a chapter in ${topic.name}. ${qs.length} practice questions are bundled with worked explanations. Use the key facts for a first pass, then cover the answer column in the quick-revision table and recall each one.`,
  });
  if (facts.length > 0) {
    blocks.push({ type: 'key_facts', heading: 'Key facts to remember', items: facts });
  }
  if (rows.length > 0) {
    blocks.push({ type: 'table', heading: 'Quick revision', headers: ['Question', 'Answer'], rows });
  }
  if (traps.length > 0) {
    blocks.push({ type: 'table', heading: 'Common traps', headers: ['Option', 'Why it is not the answer'], rows: traps });
  }
  blocks.push({
    type: 'callout',
    kind: 'tip',
    title: 'Exam tip',
    body: 'Read the key facts once, then hide the Answer column and recall each row. Anything you miss goes back into your revision list.',
  });
  if (didYouKnow) {
    blocks.push({ type: 'callout', kind: 'success', title: 'Did you know?', body: didYouKnow });
  }

  return {
    topicId,
    chapterId,
    title: meta.title,
    subtitle: meta.subtitle,
    examWeight: meta.examWeight,
    readTimeMin: meta.readTimeMin,
    blocks,
  };
}
