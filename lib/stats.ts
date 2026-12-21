import {
  countAptitudeChapter,
  getAptitudeChapter,
  getAptitudeSubject,
  getChapter,
  getChapterQuestionCount,
  getTopic,
} from './data';
import { DAILY_MINUTES_MAX, DAILY_MINUTES_MIN } from './limits';

// ---------------------------------------------------------------------------
// Persisted progress types (Phase 2)
// ---------------------------------------------------------------------------

export interface ChapterStat {
  attempts: number;
  correct: number;
  wrong: number;
  lastAttempt: number;
}

export interface QuizHistoryEntry {
  at: number;
  mode: string;
  label: string;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  /** Percentage 0–100 (as computed in finishQuiz). */
  accuracy: number;
  timeSpent: number;
}

export interface ExamSectionResult {
  id: string;
  name: string;
  total: number;
  correct: number;
  wrong: number;
  unattempted: number;
  score: number;
  maxScore: number;
}

export interface ExamHistoryEntry {
  id: string;
  at: number;
  source: 'mock' | 'pyq';
  examId: string;
  sourceId: string;
  title: string;
  total: number;
  correct: number;
  wrong: number;
  unattempted: number;
  score: number;
  maxScore: number;
  /** Percentage 0–100: correct ÷ total questions. */
  accuracy: number;
  timeSpent: number;
  sections: ExamSectionResult[];
}

export type ActiveExamMode = 'ssc_cgl' | 'rrb_ntpc_sm' | 'both';

export interface CbatHistoryEntry {
  id: string;
  at: number;
  batteryId: string;
  title: string;
  correct: number;
  total: number;
  accuracy: number;
  avgTimeMs: number;
  estimatedTScore: number;
  passed: boolean;
}

export interface ExamProfile {
  /** Local date `YYYY-MM-DD`, or null when not set. */
  examDate: string | null;
  dailyMinutes: number;
  /** Legacy target score kept in sync with SSC CGL target (out of 200). */
  targetScore: number;
  sscTarget: number;
  rrbCbt1Target: number;
  rrbCbt2Target: number;
  activeExam: ActiveExamMode;
}

export const DEFAULT_EXAM_PROFILE: ExamProfile = {
  examDate: null,
  dailyMinutes: 45,
  targetScore: 150,
  sscTarget: 150,
  rrbCbt1Target: 75,
  rrbCbt2Target: 90,
  activeExam: 'ssc_cgl',
};

/** dateISO -> completed focus task ids. */
export type FocusDoneMap = Record<string, string[]>;

export const MAX_QUIZ_HISTORY = 40;
export const MAX_EXAM_HISTORY = 25;
export const MAX_CBAT_HISTORY = 30;

// ---------------------------------------------------------------------------
// Small numeric helpers
// ---------------------------------------------------------------------------

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function nonNegInt(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

function nonNegNumber(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

function plainNumber(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** True for a real calendar date written as `YYYY-MM-DD`. */
export function isValidISODate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

// ---------------------------------------------------------------------------
// Chapter keys
// ---------------------------------------------------------------------------

/** `topicId|chapterId` for bank questions. */
export function bankChapterKey(topicId: string, chapterId: string): string {
  return `${topicId}|${chapterId}`;
}

/** `apt:subjectId|chapterId` for aptitude chapters. */
export function aptitudeChapterKey(subjectId: string, chapterId: string): string {
  return `apt:${subjectId}|${chapterId}`;
}

/** Chapter key for a bank qid (`topic|chapter|index`), or null if malformed. */
export function chapterKeyForQid(qid: string): string | null {
  if (typeof qid !== 'string') return null;
  const parts = qid.split('|');
  if (parts.length !== 3 || !parts[0] || !parts[1]) return null;
  return `${parts[0]}|${parts[1]}`;
}

export function isValidChapterKey(key: string): boolean {
  if (typeof key !== 'string' || key.length === 0) return false;
  if (key.startsWith('apt:')) {
    const parts = key.slice(4).split('|');
    return parts.length === 2 && parts[0].length > 0 && parts[1].length > 0;
  }
  const parts = key.split('|');
  return parts.length === 2 && parts[0].length > 0 && parts[1].length > 0;
}

interface ResolvedChapter {
  kind: 'bank' | 'aptitude';
  topicId: string;
  chapterId: string;
  topicName: string;
  chapterName: string;
  totalQuestions: number;
  route: string;
}

function resolveChapter(key: string): ResolvedChapter | null {
  if (key.startsWith('apt:')) {
    const parts = key.slice(4).split('|');
    if (parts.length !== 2) return null;
    const [subjectId, chapterId] = parts;
    if (!subjectId || !chapterId) return null;
    const subject = getAptitudeSubject(subjectId);
    const chapter = getAptitudeChapter(subjectId, chapterId);
    if (!subject || !chapter) return null;
    return {
      kind: 'aptitude',
      topicId: subjectId,
      chapterId,
      topicName: subject.name,
      chapterName: chapter.name,
      totalQuestions: countAptitudeChapter(chapter),
      route: `/study/aptitude/${subjectId}/${chapterId}`,
    };
  }
  const parts = key.split('|');
  if (parts.length !== 2) return null;
  const [topicId, chapterId] = parts;
  if (!topicId || !chapterId) return null;
  const topic = getTopic(topicId);
  const chapter = getChapter(topicId, chapterId);
  if (!topic || !chapter) return null;
  return {
    kind: 'bank',
    topicId,
    chapterId,
    topicName: topic.name,
    chapterName: chapter.name,
    totalQuestions: getChapterQuestionCount(chapter),
    route: `/chapter/${topicId}/${chapterId}`,
  };
}

// ---------------------------------------------------------------------------
// Sanitizers for persisted store fields
// ---------------------------------------------------------------------------

export function sanitizeChapterStats(raw: unknown): Record<string, ChapterStat> {
  const out: Record<string, ChapterStat> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!isValidChapterKey(key) || !v || typeof v !== 'object') continue;
    const val = v as Record<string, unknown>;
    const attempts = nonNegInt(val.attempts);
    if (attempts <= 0) continue;
    const correct = Math.min(attempts, nonNegInt(val.correct));
    const wrong = Math.min(attempts - correct, nonNegInt(val.wrong));
    out[key] = {
      attempts,
      correct,
      wrong,
      lastAttempt: nonNegNumber(val.lastAttempt),
    };
  }
  return out;
}

export function sanitizeQuizHistory(raw: unknown): QuizHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: QuizHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const x = item as Record<string, unknown>;
    const at = nonNegNumber(x.at);
    const total = nonNegInt(x.total);
    if (at <= 0 || total <= 0) continue;
    const correct = Math.min(total, nonNegInt(x.correct));
    const wrong = Math.min(total - correct, nonNegInt(x.wrong));
    const skipped = Math.min(total - correct - wrong, nonNegInt(x.skipped));
    out.push({
      at,
      mode: typeof x.mode === 'string' && x.mode ? x.mode : 'practice',
      label: typeof x.label === 'string' && x.label ? x.label : 'Quiz',
      total,
      correct,
      wrong,
      skipped,
      accuracy: clamp(Math.round(plainNumber(x.accuracy, 0)), 0, 100),
      timeSpent: nonNegInt(x.timeSpent),
    });
    if (out.length >= MAX_QUIZ_HISTORY) break;
  }
  return out;
}

function sanitizeExamSection(raw: unknown): ExamSectionResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const x = raw as Record<string, unknown>;
  const total = nonNegInt(x.total);
  if (total <= 0) return null;
  const correct = Math.min(total, nonNegInt(x.correct));
  const wrong = Math.min(total - correct, nonNegInt(x.wrong));
  const unattempted = Math.min(total - correct - wrong, nonNegInt(x.unattempted));
  const maxScore = nonNegNumber(x.maxScore);
  return {
    id: typeof x.id === 'string' && x.id ? x.id : 'section',
    name: typeof x.name === 'string' && x.name ? x.name : 'Section',
    total,
    correct,
    wrong,
    unattempted,
    score: clamp(plainNumber(x.score, 0), -maxScore - 1000, maxScore + 1000),
    maxScore,
  };
}

export function sanitizeExamHistory(raw: unknown): ExamHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: ExamHistoryEntry[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const x = item as Record<string, unknown>;
    const at = nonNegNumber(x.at);
    const total = nonNegInt(x.total);
    if (at <= 0 || total <= 0) continue;
    const correct = Math.min(total, nonNegInt(x.correct));
    const wrong = Math.min(total - correct, nonNegInt(x.wrong));
    const unattempted = Math.min(total - correct - wrong, nonNegInt(x.unattempted));
    const sections: ExamSectionResult[] = [];
    if (Array.isArray(x.sections)) {
      for (const sec of x.sections) {
        const clean = sanitizeExamSection(sec);
        if (clean) sections.push(clean);
      }
    }
    const maxScore = nonNegNumber(x.maxScore);
    out.push({
      id: typeof x.id === 'string' && x.id ? x.id : `exam_${at}_${i}`,
      at,
      source: x.source === 'pyq' ? 'pyq' : 'mock',
      examId: typeof x.examId === 'string' ? x.examId : '',
      sourceId: typeof x.sourceId === 'string' ? x.sourceId : '',
      title: typeof x.title === 'string' && x.title ? x.title : 'Exam',
      total,
      correct,
      wrong,
      unattempted,
      score: plainNumber(x.score, 0),
      maxScore,
      accuracy: clamp(nonNegNumber(x.accuracy), 0, 100),
      timeSpent: nonNegInt(x.timeSpent),
      sections,
    });
    if (out.length >= MAX_EXAM_HISTORY) break;
  }
  return out;
}

export function sanitizeExamProfile(raw: unknown): ExamProfile {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_EXAM_PROFILE };
  const x = raw as Record<string, unknown>;
  const activeExam: ActiveExamMode =
    x.activeExam === 'rrb_ntpc_sm' || x.activeExam === 'both' || x.activeExam === 'ssc_cgl'
      ? x.activeExam
      : DEFAULT_EXAM_PROFILE.activeExam;
  const legacyTarget = Math.round(clamp(plainNumber(x.targetScore, DEFAULT_EXAM_PROFILE.targetScore), 0, 200));
  const sscTarget = Math.round(
    clamp(plainNumber(x.sscTarget !== undefined ? x.sscTarget : legacyTarget, DEFAULT_EXAM_PROFILE.sscTarget), 0, 200)
  );
  const rrbCbt1Target = Math.round(
    clamp(plainNumber(x.rrbCbt1Target, DEFAULT_EXAM_PROFILE.rrbCbt1Target), 0, 100)
  );
  const rrbCbt2Target = Math.round(
    clamp(plainNumber(x.rrbCbt2Target, DEFAULT_EXAM_PROFILE.rrbCbt2Target), 0, 120)
  );
  return {
    examDate: isValidISODate(x.examDate) ? x.examDate : null,
    dailyMinutes: Math.round(clamp(plainNumber(x.dailyMinutes, DEFAULT_EXAM_PROFILE.dailyMinutes), DAILY_MINUTES_MIN, DAILY_MINUTES_MAX)),
    targetScore: sscTarget,
    sscTarget,
    rrbCbt1Target,
    rrbCbt2Target,
    activeExam,
  };
}

export function sanitizeCbatHistory(raw: unknown): CbatHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: CbatHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const x = item as Record<string, unknown>;
    const at = nonNegNumber(x.at);
    const total = nonNegInt(x.total);
    if (at <= 0 || total <= 0) continue;
    const correct = Math.min(total, nonNegInt(x.correct));
    out.push({
      id: typeof x.id === 'string' && x.id.length > 0 ? x.id : `cbat_${at}`,
      at,
      batteryId: typeof x.batteryId === 'string' ? x.batteryId : 'intelligence',
      title: typeof x.title === 'string' ? x.title : 'CBAT Drill',
      correct,
      total,
      accuracy: clamp(nonNegNumber(x.accuracy), 0, 100),
      avgTimeMs: nonNegInt(x.avgTimeMs),
      estimatedTScore: Math.round(clamp(plainNumber(x.estimatedTScore, 0), 20, 80)),
      passed: Boolean(x.passed),
    });
    if (out.length >= MAX_CBAT_HISTORY) break;
  }
  return out;
}

export function sanitizeFocusDone(raw: unknown): FocusDoneMap {
  const out: FocusDoneMap = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!isValidISODate(key) || !Array.isArray(v)) continue;
    const ids: string[] = [];
    for (const id of v) {
      if (typeof id === 'string' && id.length > 0 && id.length <= 120 && !ids.includes(id)) {
        ids.push(id);
      }
    }
    if (ids.length > 0) out[key] = ids.slice(0, 12);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Score simulator
// ---------------------------------------------------------------------------

export interface ScorePlan {
  targetScore: number;
  accuracyPct: number;
  /** Net marks gained per attempted question at this accuracy. */
  marksPerQuestion: number;
  requiredAttempts: number;
  requiredCorrect: number;
  requiredWrong: number;
  totalQuestions: number;
  feasible: boolean;
  /** Best possible score if all questions are attempted at this accuracy. */
  maxScoreAtAccuracy: number;
  /** Accuracy needed to reach the target while attempting all questions. */
  minAccuracyPct: number | null;
  message: string;
}

/**
 * Exam simulator:
 * required attempts = target ÷ (correctMark × accuracy − |wrongMark| × (1 − accuracy)).
 */
export function simulateScore(
  targetScore: number,
  accuracyPct: number,
  totalQuestions = 100,
  correctMark = 2,
  wrongMark = -0.5
): ScorePlan | null {
  if (!Number.isFinite(targetScore) || !Number.isFinite(accuracyPct) || totalQuestions <= 0 || correctMark <= 0) {
    return null;
  }
  const total = Math.floor(totalQuestions);
  const maxMarks = total * correctMark;
  const target = clamp(targetScore, 0, maxMarks);
  const accuracy = clamp(accuracyPct, 0, 100);
  const a = accuracy / 100;
  const penalty = Math.abs(wrongMark);
  const rawMarksPerQuestion = correctMark * a - penalty * (1 - a);

  if (target <= 0) {
    return {
      targetScore: 0,
      accuracyPct: accuracy,
      marksPerQuestion: round2(rawMarksPerQuestion),
      requiredAttempts: 0,
      requiredCorrect: 0,
      requiredWrong: 0,
      totalQuestions: total,
      feasible: true,
      maxScoreAtAccuracy: Math.max(0, round2(total * rawMarksPerQuestion)),
      minAccuracyPct: 0,
      message: `Set a target above 0 to see how many attempts you need.`,
    };
  }
  if (rawMarksPerQuestion <= 0) return null;

  const requiredAttempts = Math.max(1, Math.ceil(target / rawMarksPerQuestion - 1e-9));
  const feasible = requiredAttempts <= total;
  const requiredCorrect = Math.min(requiredAttempts, Math.round(requiredAttempts * a));
  const requiredWrong = requiredAttempts - requiredCorrect;
  const maxScoreAtAccuracy = Math.max(0, round2(total * rawMarksPerQuestion));
  const minAccuracyPct = round1(clamp(((target / total + penalty) / (correctMark + penalty)) * 100, 0, 100));

  const message = feasible
    ? `Attempt about ${requiredAttempts} questions (${requiredCorrect} correct, ${requiredWrong} wrong) at ${round1(accuracy)}% accuracy to reach ${round2(target)} marks.`
    : `At ${round1(accuracy)}% accuracy, all ${total} questions give about ${maxScoreAtAccuracy} marks. Raise accuracy to ~${minAccuracyPct}% or lower the target.`;

  return {
    targetScore: round2(target),
    accuracyPct: round1(accuracy),
    marksPerQuestion: round2(rawMarksPerQuestion),
    requiredAttempts,
    requiredCorrect,
    requiredWrong,
    totalQuestions: total,
    feasible,
    maxScoreAtAccuracy,
    minAccuracyPct,
    message,
  };
}

// ---------------------------------------------------------------------------
// Chapter stat updates
// ---------------------------------------------------------------------------

/** Add one quiz's answered bank questions to chapter stats. Pure: returns the same object when nothing changes. */
export function applyQuizToChapterStats(
  current: Record<string, ChapterStat>,
  questions: { answer: number }[],
  answers: (number | null)[],
  qids: (string | null)[],
  now: number
): Record<string, ChapterStat> {
  let next: Record<string, ChapterStat> | null = null;
  const len = questions.length;
  for (let i = 0; i < len; i++) {
    const ans = answers[i];
    const qid = qids[i];
    if (ans === null || ans === undefined || !qid) continue;
    const key = chapterKeyForQid(qid);
    if (!key) continue;
    if (!next) next = { ...current };
    const prev = next[key] ?? { attempts: 0, correct: 0, wrong: 0, lastAttempt: 0 };
    const isCorrect = ans === questions[i].answer;
    next[key] = {
      attempts: prev.attempts + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
      wrong: prev.wrong + (isCorrect ? 0 : 1),
      lastAttempt: now,
    };
  }
  return next ?? current;
}

/** Add one aptitude set result (total includes skipped questions) to chapter stats. */
export function applyAptitudeToChapterStats(
  current: Record<string, ChapterStat>,
  subjectId: string,
  chapterId: string,
  correct: number,
  total: number,
  now: number
): Record<string, ChapterStat> {
  if (!subjectId || !chapterId) return current;
  if (!getAptitudeSubject(subjectId) || !getAptitudeChapter(subjectId, chapterId)) return current;
  const cleanTotal = Math.floor(total);
  if (!Number.isFinite(cleanTotal) || cleanTotal <= 0) return current;
  const cleanCorrect = clamp(Math.round(Number.isFinite(correct) ? correct : 0), 0, cleanTotal);
  const key = aptitudeChapterKey(subjectId, chapterId);
  const prev = current[key] ?? { attempts: 0, correct: 0, wrong: 0, lastAttempt: 0 };
  return {
    ...current,
    [key]: {
      attempts: prev.attempts + cleanTotal,
      correct: prev.correct + cleanCorrect,
      wrong: prev.wrong + (cleanTotal - cleanCorrect),
      lastAttempt: now,
    },
  };
}

// ---------------------------------------------------------------------------
// Weak chapter ranking
// ---------------------------------------------------------------------------

export interface MistakeLike {
  count: number;
  lastWrong: number;
}

export interface WeakChapter {
  key: string;
  kind: 'bank' | 'aptitude';
  /** Bank topic id, or aptitude subject id. */
  topicId: string;
  chapterId: string;
  topicName: string;
  chapterName: string;
  attempts: number;
  correct: number;
  wrong: number;
  /** Percentage 0–100, or null when no attempts have been recorded yet. */
  accuracy: number | null;
  mistakeCount: number;
  totalQuestions: number;
  /** Attempts ÷ total questions, clamped 0–1. */
  coverage: number;
  lastAttempt: number | null;
  score: number;
  reasons: string[];
  /** Expo Router path to the chapter screen. */
  route: string;
}

export interface WeakChapterInput {
  chapterStats: Record<string, ChapterStat>;
  mistakes: Record<string, MistakeLike>;
  /** Reference clock in ms (defaults to Date.now()); useful for tests. */
  now?: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Rank practised chapters (and mistake-only chapters) by how much they need attention. Pure; never returns NaN. */
export function rankWeakChapters(input: WeakChapterInput, limit = 5): WeakChapter[] {
  const stats = input.chapterStats ?? {};
  const mistakes = input.mistakes ?? {};
  const now = typeof input.now === 'number' && Number.isFinite(input.now) ? input.now : Date.now();

  const mistakeByChapter = new Map<string, number>();
  for (const [qid, entry] of Object.entries(mistakes)) {
    const key = chapterKeyForQid(qid);
    if (!key) continue;
    const count = nonNegInt(entry?.count);
    if (count <= 0) continue;
    mistakeByChapter.set(key, (mistakeByChapter.get(key) ?? 0) + count);
  }

  const keys = new Set<string>();
  for (const key of Object.keys(stats)) keys.add(key);
  for (const key of mistakeByChapter.keys()) keys.add(key);

  const out: WeakChapter[] = [];
  for (const key of keys) {
    const resolved = resolveChapter(key);
    if (!resolved) continue;
    const rawStat = stats[key];
    const attempts = rawStat ? nonNegInt(rawStat.attempts) : 0;
    const correct = rawStat ? Math.min(attempts, nonNegInt(rawStat.correct)) : 0;
    const wrong = rawStat ? Math.min(attempts - correct, nonNegInt(rawStat.wrong)) : 0;
    const mistakeCount = mistakeByChapter.get(key) ?? 0;
    if (attempts <= 0 && mistakeCount <= 0) continue;

    const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : null;
    const coverage = resolved.totalQuestions > 0 ? clamp(attempts / resolved.totalQuestions, 0, 1) : 0;
    const lastAttempt = rawStat ? nonNegNumber(rawStat.lastAttempt) : 0;
    const daysSince = lastAttempt > 0 ? Math.max(0, (now - lastAttempt) / DAY_MS) : null;

    // Score out of ~84: accuracy errors (0–50), mistakes (0–20), staleness (0–10), low coverage (0–4).
    const accuracyPart =
      attempts > 0 && accuracy !== null
        ? (1 - correct / attempts) * (30 + Math.min(attempts, 10) * 2)
        : 0;
    const mistakePart = mistakeCount > 0 ? Math.min(20, mistakeCount * 3 + 8) : 0;
    const recencyPart =
      daysSince === null ? 5 : Math.min(10, (daysSince / 3) * 10);
    const coveragePart =
      attempts > 0 && coverage < 0.25 && resolved.totalQuestions > 20 ? 4 : 0;
    const score = round1(accuracyPart + mistakePart + recencyPart + coveragePart);

    const reasons: string[] = [];
    if (accuracy !== null && accuracy < 60) reasons.push(`Low accuracy (${accuracy}%)`);
    else if (accuracy !== null && accuracy < 75) reasons.push(`Accuracy ${accuracy}%`);
    if (mistakeCount > 0) {
      reasons.push(`${mistakeCount} mistake${mistakeCount === 1 ? '' : 's'}`);
    }
    if (lastAttempt === 0) {
      if (mistakeCount > 0) reasons.push('No practice attempts yet');
    } else if (daysSince !== null && daysSince >= 3) {
      reasons.push(`Not practised for ${Math.floor(daysSince)} days`);
    }
    if (attempts > 0 && attempts < 3) {
      reasons.push(`Only ${attempts} attempt${attempts === 1 ? '' : 's'}`);
    }
    if (attempts > 0 && coverage > 0 && coverage < 0.2 && resolved.totalQuestions >= 20) {
      reasons.push(`Covered ${Math.max(1, Math.round(coverage * 100))}% of chapter`);
    }

    out.push({
      key,
      kind: resolved.kind,
      topicId: resolved.topicId,
      chapterId: resolved.chapterId,
      topicName: resolved.topicName,
      chapterName: resolved.chapterName,
      attempts,
      correct,
      wrong,
      accuracy,
      mistakeCount,
      totalQuestions: resolved.totalQuestions,
      coverage,
      lastAttempt: lastAttempt > 0 ? lastAttempt : null,
      score,
      reasons: reasons.slice(0, 4),
      route: resolved.route,
    });
  }

  out.sort(
    (a, b) =>
      b.score - a.score ||
      b.mistakeCount - a.mistakeCount ||
      b.attempts - a.attempts ||
      a.key.localeCompare(b.key)
  );
  return out.slice(0, Math.max(0, limit));
}

// ---------------------------------------------------------------------------
// Weak section ranking (from full mock / PYQ exam history)
// ---------------------------------------------------------------------------

export interface WeakSection {
  key: string;
  id: string;
  name: string;
  /** Number of exam attempts included. */
  tests: number;
  questions: number;
  correct: number;
  wrong: number;
  unattempted: number;
  /** Percentage 0–100: correct ÷ questions (unattempted count as not correct). */
  accuracy: number;
  /** Percentage of maximum marks scored (0–100). */
  avgScorePct: number;
  lastAt: number;
  score: number;
  reasons: string[];
}

/** Aggregate section performance across recorded mock/PYQ attempts, weakest first. Pure. */
export function rankWeakSections(history: ExamHistoryEntry[], limit = 5): WeakSection[] {
  if (!Array.isArray(history)) return [];
  interface Acc {
    id: string;
    name: string;
    nameAt: number;
    tests: number;
    questions: number;
    correct: number;
    wrong: number;
    unattempted: number;
    score: number;
    maxScore: number;
    lastAt: number;
  }
  const map = new Map<string, Acc>();
  for (const entry of history) {
    if (!entry || !Array.isArray(entry.sections)) continue;
    const at = nonNegNumber(entry.at);
    for (const sec of entry.sections) {
      if (!sec || !sec.id || !(sec.total > 0)) continue;
      const key = sec.id;
      const prev = map.get(key);
      if (!prev) {
        map.set(key, {
          id: sec.id,
          name: sec.name || sec.id,
          nameAt: at,
          tests: 1,
          questions: sec.total,
          correct: sec.correct,
          wrong: sec.wrong,
          unattempted: sec.unattempted,
          score: sec.score,
          maxScore: sec.maxScore,
          lastAt: at,
        });
      } else {
        prev.tests += 1;
        prev.questions += sec.total;
        prev.correct += sec.correct;
        prev.wrong += sec.wrong;
        prev.unattempted += sec.unattempted;
        prev.score += sec.score;
        prev.maxScore += sec.maxScore;
        if (at >= prev.nameAt) {
          prev.nameAt = at;
          prev.name = sec.name || prev.name;
        }
        if (at > prev.lastAt) prev.lastAt = at;
      }
    }
  }

  const out: WeakSection[] = [];
  for (const acc of map.values()) {
    if (acc.questions <= 0) continue;
    const accuracy = Math.round(clamp(acc.correct / acc.questions, 0, 1) * 100);
    const rawPct = acc.maxScore > 0 ? (acc.score / acc.maxScore) * 100 : 0;
    const avgScorePct = Math.round(clamp(rawPct, 0, 100));
    const score = round1(
      (1 - avgScorePct / 100) * 70 +
        Math.min(acc.tests, 5) * 4 +
        Math.min(10, (acc.unattempted / acc.questions) * 10)
    );
    const reasons: string[] = [`Avg score ${avgScorePct}%`];
    if (accuracy < 60) reasons.push(`Low accuracy (${accuracy}%)`);
    if (acc.unattempted > 0) reasons.push(`${acc.unattempted} left unattempted`);
    if (acc.tests === 1) reasons.push('Based on 1 test');
    out.push({
      key: acc.id,
      id: acc.id,
      name: acc.name,
      tests: acc.tests,
      questions: acc.questions,
      correct: acc.correct,
      wrong: acc.wrong,
      unattempted: acc.unattempted,
      accuracy,
      avgScorePct,
      lastAt: acc.lastAt,
      score,
      reasons: reasons.slice(0, 4),
    });
  }

  out.sort(
    (a, b) =>
      b.score - a.score ||
      b.lastAt - a.lastAt ||
      a.key.localeCompare(b.key)
  );
  return out.slice(0, Math.max(0, limit));
}
