import { Question } from './data';

export const NORMAL_SET_SIZE = 10;
export const LAST_SET_SIZE = 20;
export const PASSAGE_GROUP_THRESHOLD = 0.8;

export function buildSets(questions: Question[]): number[][] {
  const passageGroups = new Map<string, number[]>();
  const solo: number[] = [];

  questions.forEach((q, i) => {
    const pg = q.passageGroup;
    if (pg) {
      if (!passageGroups.has(pg)) passageGroups.set(pg, []);
      passageGroups.get(pg)!.push(i);
    } else {
      solo.push(i);
    }
  });

  const total = questions.length;
  const withPassage = total - solo.length;

  if (withPassage / total >= PASSAGE_GROUP_THRESHOLD) {
    const sets: number[][] = [];
    for (const group of passageGroups.values()) sets.push(group);
    for (const idx of solo) sets.push([idx]);
    return sets;
  }

  const sets: number[][] = [];
  for (let i = 0; i < total; i += NORMAL_SET_SIZE) {
    const remaining = total - i;
    if (remaining <= LAST_SET_SIZE) {
      sets.push(Array.from({ length: remaining }, (_, k) => i + k));
      break;
    }
    sets.push(Array.from({ length: NORMAL_SET_SIZE }, (_, k) => i + k));
  }
  return sets;
}

export function getChapterSetCount(questions: Question[]): number {
  return buildSets(questions).length;
}

export function getTopicSetCount(topics: { chapters: Chapter[] }[]): number {
  let count = 0;
  for (const topic of topics) {
    for (const chapter of topic.chapters) {
      count += getChapterSetCount(chapter.questions);
    }
  }
  return count;
}

export interface Chapter {
  questions: Question[];
}

export interface SessionResult {
  correct: number;
  wrong: number;
  skipped: number;
  timeSpent: number;
  streak3: number;
  streak5: number;
  streak10: number;
  accuracy: number;
}

export function calculateSessionCoins(
  result: SessionResult,
  opts: {
    isDailyQuiz?: boolean;
    isMock?: boolean;
    setComplete?: boolean;
  } = {}
): number {
  let coins = 0;

  if (opts.isMock) {
    return 0;
  }

  if (opts.isDailyQuiz) {
    coins += 200;
  }

  if (opts.setComplete) {
    coins += 20;
  }

  if (result.accuracy >= 100) coins += 50;
  else if (result.accuracy >= 80) coins += 30;

  coins += result.streak3 * 5;
  coins += result.streak5 * 10;
  coins += result.streak10 * 25;

  if (!opts.isDailyQuiz && !opts.isMock) {
    coins += result.correct * 1;
  }

  return coins;
}

export function getDailyQuizQuestions(dateISO: string, allQuestions: Question[]): Question[] {
  let hash = 0;
  for (let i = 0; i < dateISO.length; i++) {
    hash = ((hash << 5) - hash) + dateISO.charCodeAt(i);
    hash |= 0;
  }
  const seeded = Math.abs(hash);

  const shuffled = [...allQuestions].sort((a, b) => {
    const ha = hashString(a.q + a.explain);
    const hb = hashString(b.q + b.explain);
    return (ha % 1000) - (hb % 1000);
  });

  return shuffled.slice(0, 20);
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function getMockSections(): { id: string; name: string; questions: Question[] }[] {
  return [];
}