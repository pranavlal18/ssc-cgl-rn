import bank from '../assets/data/bank.json';
import aptitude from '../assets/data/aptitude.json';
import oneliners from '../assets/data/oneliners.json';
import pyq from '../assets/data/pyq.json';
import currentAffairs from '../assets/data/current_affairs.json';

export interface RawQuestion {
  q: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  explain: string;
  passage?: string | null;
  passageGroup?: string | null;
}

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
  return {
    q: raw[0] ?? '',
    options: [raw[1]?.[0] ?? '', raw[1]?.[1] ?? '', raw[1]?.[2] ?? '', raw[1]?.[3] ?? ''],
    answer: raw[2] ?? 0,
    explain: raw[3] ?? '',
    passage: raw[4] ?? null,
    passageGroup: raw[5] ?? null,
  };
}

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
  meta: {
    generated: string;
    source: string;
    exam: string;
  };
  topics: Topic[];
}

function parseChapter(ch: any, index: number): Chapter {
  const rawQuestions = ch.qs ?? ch.questions ?? [];
  return {
    id: ch.id ?? ch.name?.toLowerCase().replace(/\s+/g, '_') ?? `ch_${index}`,
    name: ch.name ?? ch.title ?? `Chapter ${index + 1}`,
    nameHi: ch.name_hi ?? ch.nameHi,
    questions: rawQuestions.map((q: any, i: number) => parseQuestion(q)),
  };
}

function parseTopic(t: any, index: number): Topic {
  return {
    id: t.key ?? t.id ?? `topic_${index}`,
    key: t.key ?? '',
    name: t.name ?? '',
    nameHi: t.name_hi ?? t.nameHi,
    blurb: t.blurb,
    blurbHi: t.blurb_hi ?? t.blurbHi,
    grad: t.grad,
    folder: t.folder,
    chapters: (t.chapters ?? []).map((ch: any, i: number) => parseChapter(ch, i)),
  };
}

export interface AptitudeSubject {
  id: string;
  name: string;
  icon?: string;
  chapters: AptitudeChapter[];
}

export interface AptitudeChapter {
  id: string;
  name: string;
  emoji?: string;
  types: Record<string, AptitudeType>;
}

export interface AptitudeType {
  id: string;
  name: string;
  sets: number[][][];
  levels?: Record<string, { sets: number[][][] }>;
}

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

export interface PYQExam {
  id: string;
  name: string;
  emoji?: string;
  category?: string;
  paperType?: string;
  sets: number;
  sections: PYQSection[];
}

export interface PYQSection {
  id: string;
  name: string;
  emoji?: string;
  topics: PYQTopic[];
}

export interface PYQTopic {
  id: string;
  name: string;
  exams: string[];
  setIdx: number[];
}

export interface CADay {
  date: string;
  items: CAItem[];
}

export interface CAItem {
  q: string;
  options: string[];
  answer: number;
  explain: string;
  category: string;
  title?: string;
}

export interface CAData {
  generated?: string;
  days: CADay[];
}

const rawBank = bank as any;
const rawAptitude = aptitude as any;
const rawOneliners = oneliners as any;
const rawPyq = pyq as any;
const rawCA = currentAffairs as any;

export const DATA = {
  bank: {
    meta: rawBank.meta,
    topics: (rawBank.topics ?? []).map((t: any, i: number) => parseTopic(t, i)),
  } as BankData,
  aptitude: {
    subjects: (rawAptitude.subjects ?? []).map((s: any) => ({
      id: s.id,
      name: s.name,
      icon: s.icon,
      chapters: (s.chapters ?? []).map((ch: any) => ({
        id: ch.id,
        name: ch.name,
        emoji: ch.emoji,
        types: ch.types ?? {},
      })),
    })),
  } as { subjects: AptitudeSubject[] },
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
        items: ch.items ?? [],
      })),
    })),
  } as { subjects: OnelinerSubject[] },
  pyq: {
    exams: (rawPyq.exams ?? []).map((e: any) => ({
      id: e.id,
      name: e.name,
      emoji: e.emoji,
      category: e.category,
      paperType: e.paper_type,
      sets: e.sets,
      sections: (rawPyq.sections ?? [])
        .filter((sec: any) => sec.topics?.some((t: any) => t.exams?.includes(e.id)))
        .map((sec: any) => ({
          id: sec.id,
          name: sec.name,
          emoji: sec.emoji,
          topics: (sec.topics ?? []).map((t: any) => ({
            id: t.id,
            name: t.name,
            exams: t.exams ?? [],
            setIdx: t.set_idx ?? [],
          })),
        })),
    })),
    sections: rawPyq.sections ?? [],
    sets: rawPyq.sets ?? [],
  } as { exams: PYQExam[]; sections: PYQSection[]; sets: any[] },
  currentAffairs: {
    generated: rawCA.generated,
    days: (rawCA.days ?? []).map((d: any) => ({
      date: d.date,
      items: (d.items ?? []).map((item: any) => ({
        q: item[0],
        options: item[1],
        answer: item[2],
        explain: item[3],
        category: item[4],
        title: item[5],
      })),
    })),
  } as CAData,
};

export function getTopic(topicId: string): Topic | undefined {
  return DATA.bank.topics.find(t => t.id === topicId);
}

export function getChapter(topicId: string, chapterId: string): Chapter | undefined {
  return getTopic(topicId)?.chapters.find(c => c.id === chapterId);
}

export function getQuestions(topicId: string, chapterId: string): Question[] {
  return getChapter(topicId, chapterId)?.questions ?? [];
}

export function getAptitudeSubject(subjectId: string): AptitudeSubject | undefined {
  return DATA.aptitude.subjects.find(s => s.id === subjectId);
}

export function getAptitudeChapter(subjectId: string, chapterId: string): AptitudeChapter | undefined {
  return getAptitudeSubject(subjectId)?.chapters.find(c => c.id === chapterId);
}

export function getOnelinerSubject(subjectId: string): OnelinerSubject | undefined {
  return DATA.oneliners.subjects.find(s => s.id === subjectId);
}

export function getOnelinerChapter(subjectId: string, chapterId: string): OnelinerChapter | undefined {
  return getOnelinerSubject(subjectId)?.chapters.find(c => c.id === chapterId);
}

export function getPYQExam(examId: string): PYQExam | undefined {
  return DATA.pyq.exams.find(e => e.id === examId);
}

export function getPYQSection(examId: string, sectionId: string): PYQSection | undefined {
  return getPYQExam(examId)?.sections.find(s => s.id === sectionId);
}

export function getCAData(): CAData {
  return DATA.currentAffairs;
}

export function getChapterSetCount(topicId: string, chapterId: string): number {
  const chapter = getChapter(topicId, chapterId);
  if (!chapter) return 0;
  const { buildSets } = require('./mechanics');
  return buildSets(chapter.questions).length;
}

export function getTopicSetCount(topicId: string): number {
  const topic = getTopic(topicId);
  if (!topic) return 0;
  const { buildSets } = require('./mechanics');
  let count = 0;
  for (const chapter of topic.chapters) {
    count += buildSets(chapter.questions).length;
  }
  return count;
}