import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkv, syncStorage } from '../lib/storage';
import { Question, countBankQuestions, getAptitudeChapter, getChapter, getOnelinerCardsAfter, getOnelinerCardsByQids, getTopic, pickBankEntriesAtOffsets, type OnelinerCard } from '../lib/data';
import { calculateSessionPoints, DAILY_QUIZ_TIME_LIMIT_SEC, PointBreakdownItem, pickDailyIndices } from '../lib/mechanics';
import { buildChapterSetKeys, isNewSetKey } from '../lib/practiceSets';
import { isLegacyBankQid, isStableBankQid, migratePersistedState, validateStrictState } from '../lib/contentIds';
import { getDbProgressResolver } from '../lib/progressResolver';
import { isMigrationComplete, MOCK_DRAFT_KEY } from './progressMigration';
import { parseBackup } from '../lib/progressBackup';
import { readStoredPoints, evaluateRewardGate, sanitizeRewardedAttempts } from '../lib/points';
import {
  sanitizeNotificationHistory,
  type NotificationEvent,
  type NotificationEventKind,
} from '../lib/reminders';
import {
  DEFAULT_GK_SETTINGS,
  dueGkQidsForExam,
  gradeGkCard as gradeGkCardPure,
  isGkCardId,
  isGkSessionResumable,
  isGkSubjectVisible,
  newGkRemaining,
  sanitizeGkCards,
  sanitizeGkCursor,
  sanitizeGkNewSeen,
  sanitizeGkSession,
  sanitizeGkSettings,
  takeNewCards,
  type GkCardEntry,
  type GkGrade,
  type GkRecallSettings,
  type GkSessionProgress,
} from '../lib/gkRecall';
import contentManifest from '../assets/data/sscmock.manifest.json';
import type { ExamSection } from '../lib/mock';
import { shuffleQuizPayload } from '../lib/shuffle';
import { getTodayISO, hashString, seededIndices } from '../lib/utils';
import {
  CbatHistoryEntry,
  ChapterStat,
  DEFAULT_EXAM_PROFILE,
  ExamHistoryEntry,
  ExamProfile,
  FocusDoneMap,
  MAX_CBAT_HISTORY,
  MAX_EXAM_HISTORY,
  MAX_QUIZ_HISTORY,
  QuizHistoryEntry,
  applyAptitudeToChapterStats,
  applyQuizToChapterStats,
  isValidISODate,
  sanitizeCbatHistory,
  sanitizeChapterStats,
  sanitizeExamHistory,
  sanitizeExamProfile,
  sanitizeFocusDone,
  sanitizeQuizHistory,
} from '../lib/stats';
import {
  appendStudyLog,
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
} from '../lib/study';
import type { StudyLog, StudyRecord } from '../lib/study';
import { isStreakActive, nextDailyStreak } from '../lib/streak';

export interface MistakeEntry {
  count: number;
  lastWrong: number;
  /** Spaced repetition interval in days (1 -> 3 -> 7 -> 14 -> 30). */
  intervalDays?: number;
  /** Epoch ms when this mistake is next due for revision. */
  nextReviewAt?: number;
  /** Consecutive correct reviews since last wrong answer. */
  reps?: number;
}

export const SRS_INTERVALS_DAYS = [1, 3, 7, 14, 30] as const;

export function isMistakeDue(entry: MistakeEntry, now = Date.now()): boolean {
  if (typeof entry.nextReviewAt === 'number' && Number.isFinite(entry.nextReviewAt) && entry.nextReviewAt > 0) {
    return entry.nextReviewAt <= now;
  }
  // Legacy entries without nextReviewAt are due 1 day after lastWrong.
  const base = entry.lastWrong > 0 ? entry.lastWrong : 0;
  return base + 86_400_000 <= now;
}

export type FontScaleMode = 'compact' | 'normal' | 'large';

export function fontScaleMultiplier(mode: FontScaleMode | undefined): number {
  if (mode === 'compact') return 0.9;
  if (mode === 'large') return 1.15;
  return 1;
}

export interface MockDraft {
  mockId: string;
  title: string;
  sections: ExamSection[];
  answers: (number | null)[];
  marked: boolean[];
  /** Cumulative milliseconds spent viewing each flattened question index. */
  questionTimesMs?: number[];
  /** Per-section elapsed ms for separately timed exams (resume support). */
  sectionSpentMs?: number[];
  idx: number;
  startedAt: number;
  durationSec: number;
  correctMark: number;
  wrongMark: number;
  savedAt: number;
}

export type QuizMode = 'practice' | 'daily' | 'marathon' | 'retest' | 'bookmarks' | 'smart';

export interface ActiveQuiz {
  mode: QuizMode;
  label: string;
  questions: Question[];
  /** Bank qids for bookmarks/mistakes (null when a question is not from the bank). */
  qids: (string | null)[];
  answers: (number | null)[];
  /** Completion key for practice sets (member-based `ceS2:` key). */
  setKey: string | null;
  timeLimitSec: number | null;
  startedAt: number;
}

export interface FinishResult {
  mode: QuizMode;
  points: number;
  accuracy: number;
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
  maxStreak: number;
  timeSpent: number;
  breakdown: PointBreakdownItem[];
  alreadyCompleted: boolean;
  /** Bank qids answered correctly/wrongly in this quiz (per-question, for removal prompts). */
  correctQids: string[];
  wrongQids: string[];
}

export interface StartCustomQuizInput {
  mode: Exclude<QuizMode, 'practice'>;
  label: string;
  questions: Question[];
  qids?: (string | null)[];
  timeLimitSec?: number | null;
}

export type ExamResultInput = Omit<ExamHistoryEntry, 'id' | 'at'> & { at?: number; id?: string };
export type CbatResultInput = Omit<CbatHistoryEntry, 'id' | 'at'> & { at?: number; id?: string };

interface AppState {
  darkMode: boolean;
  fontScale: FontScaleMode;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  bookmarks: string[];
  caBookmarks: string[];
  mistakes: Record<string, MistakeEntry>;
  completedSets: Record<string, true>;
  /** Unmatched legacy set keys kept after migration; never transferred to a different set. */
  dormantCompletedSets: Record<string, true>;
  streak: number;
  lastStreakDate: string | null;
  points: number;
  /** Content-identity keys of repeatable quizzes that already earned points. */
  rewardedAttempts: Record<string, true>;
  dailyQuizDone: string | null;
  activeQuiz: ActiveQuiz | null;
  mockDraft: MockDraft | null;
  // --- Phase 2: local performance tracking (Improve hub) ---
  /** Keyed by `topicId|chapterId` (bank) or `apt:subjectId|chapterId` (aptitude). */
  chapterStats: Record<string, ChapterStat>;
  quizHistory: QuizHistoryEntry[];
  examHistory: ExamHistoryEntry[];
  cbatHistory: CbatHistoryEntry[];
  examProfile: ExamProfile;
  /** dateISO -> completed Today's Focus task ids. */
  focusDone: FocusDoneMap;
  // --- Phase: Study Tracker (manual revision tracking) ---
  /** Keyed `topicId|chapterId` (bank incl. english) or `apt:subjectId|chapterId`. */
  studyRecords: Record<string, StudyRecord>;
  /** dateISO -> study/revise log entries for the day. */
  studyLog: StudyLog;
  /** dateISO -> chapter keys the user picked into that day's plan. */
  studyPicks: Record<string, string[]>;
  /** Preferred number of chapters per day (1..12, default 5). */
  studyDailyTarget: number;
  // --- GK Recall (spaced repetition over GK one-liners) ---
  gkCards: Record<string, GkCardEntry>;
  /** Last introduced one-liner id; new cards continue after it. */
  gkNewCursor: string | null;
  /** dateISO -> new cards introduced that day. */
  gkNewSeen: Record<string, number>;
  gkSettings: GkRecallSettings;
  /** Persisted active recall batch so process death resumes the same queue. */
  gkSession: GkSessionProgress | null;
  /** In-app reminder activity (never OS delivery/read/dismiss status). */
  notificationHistory: NotificationEvent[];

  toggleDarkMode: () => void;
  setFontScale: (mode: FontScaleMode) => void;
  toggleShuffleQuestions: () => void;
  toggleShuffleOptions: () => void;
  toggleBookmark: (qid: string) => void;
  removeBookmark: (qid: string) => void;
  toggleCaBookmark: (cardKey: string) => void;
  recordMistake: (qid: string) => void;
  recordMistakes: (qids: string[]) => void;
  removeMistake: (qid: string) => void;
  removeMistakes: (qids: string[]) => void;
  saveMockDraft: (draft: MockDraft) => void;
  clearMockDraft: () => void;
  /** Practice set from a chapter; returns false when the set does not exist. */
  startQuiz: (topicId: string, chapterId: string, setIndex: number) => boolean;
  startCustomQuiz: (input: StartCustomQuizInput) => void;
  /** Builds the deterministic 20-question daily quiz; false if already done today. */
  startDailyQuiz: (dateISO: string) => boolean;
  /** 60 random questions from one topic (or the whole bank), 5-minute limit. */
  startMarathonQuiz: (topicId: string | null) => boolean;
  answerQuestion: (index: number, answer: number) => void;
  finishQuiz: () => FinishResult | null;
  clearActiveQuiz: () => void;
  resetStreakIfNeeded: () => void;
  resetAllProgress: () => void;
  /** Record one submitted mock/PYQ exam (newest first, capped). */
  recordExamResult: (input: ExamResultInput) => void;
  /** Record one completed Station Master CBAT battery run (newest first, capped). */
  recordCbatResult: (input: CbatResultInput) => void;
  /** Record one finished aptitude set against its chapter. */
  recordAptitudeResult: (subjectId: string, chapterId: string, correct: number, total: number) => void;
  setExamProfile: (patch: Partial<ExamProfile>) => void;
  /** Toggle a Today's Focus task checkbox for a local date. */
  toggleFocusTask: (dateISO: string, taskId: string) => void;
  /** Mark a catalogue chapter as studied today (one action per key per local day). */
  markStudyStudied: (key: string) => void;
  /** Record a revision of an already-studied chapter today. */
  markStudyRevised: (key: string) => void;
  /** Remove a chapter's record and today's log entry for it (long-press reset). */
  resetStudyItem: (key: string) => void;
  /** Undo today's mark for a chapter, restoring the record it replaced. */
  undoStudyToday: (key: string, todayISO?: string) => void;
  /** Add a chapter to today's plan by hand. */
  addStudyPick: (key: string) => void;
  /** Remove a chapter from today's hand-picked plan. */
  removeStudyPick: (key: string) => void;
  /** Set the preferred chapters-per-day target (clamped 1..12). */
  setStudyDailyTarget: (target: number) => void;
  /** Merge validated GK Recall settings. */
  setGkSettings: (patch: Partial<GkRecallSettings>) => void;
  /** Resume the persisted batch or assemble a new one (due cards + today's new budget). */
  startGkSession: (todayISO: string, nowMs: number, force?: boolean) => void;
  /** Reveal the answer of the current session card. */
  revealGkAnswer: () => void;
  /** Grade the current session card and advance the persisted queue. */
  gradeGkSessionCard: (grade: GkGrade) => void;
  /** Append one in-app reminder event (capped, newest first). */
  logNotificationEvent: (
    kind: NotificationEventKind,
    title: string,
    detail?: string,
    route?: string
  ) => void;
  /** Clear the in-app history only; study progress and schedules are untouched. */
  clearNotificationHistory: () => void;
  /** Serialize persisted progress for local JSON backup. */
  exportProgressJson: () => string;
  /** Validate and restore progress from a JSON backup string. */
  importProgressJson: (raw: string) => { ok: true; summary: string } | { ok: false; error: string };
}

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const MAX_SAVED_KEYS = 5_000;
/** Member-based practice-set keys can be far longer than legacy `ceK_` keys. */
const MAX_SET_KEY_LENGTH = 400;

/** Bank qid accepted from UI actions: stable, or legacy until migration completes. */
function isTrackableBankQid(value: unknown): value is string {
  return isStableBankQid(value) || isLegacyBankQid(value);
}

function isValidSetKeyForMode(key: string, strict: boolean): boolean {
  if (typeof key !== 'string' || key.length === 0 || key.length > MAX_SET_KEY_LENGTH) return false;
  if (strict) return isNewSetKey(key);
  return true;
}

/** Dormant keys are unmatched legacy sets and are kept as-is after migration. */
function isValidDormantSetKeyForMode(key: string, strict: boolean): boolean {
  if (typeof key !== 'string' || key.length === 0 || key.length > MAX_SET_KEY_LENGTH) return false;
  if (strict) return key.startsWith('ceK_') || isNewSetKey(key);
  return true;
}

function readMockDraftFromStorage(): MockDraft | null {
  try {
    const raw = mmkv.getString(MOCK_DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (
      d &&
      typeof d === 'object' &&
      typeof d.mockId === 'string' &&
      Array.isArray(d.sections) &&
      Array.isArray(d.answers) &&
      Array.isArray(d.marked)
    ) {
      return d as MockDraft;
    }
    return null;
  } catch {
    return null;
  }
}

function writeMockDraftToStorage(draft: MockDraft | null): void {
  try {
    if (draft) mmkv.set(MOCK_DRAFT_KEY, JSON.stringify(draft));
    else mmkv.remove(MOCK_DRAFT_KEY);
  } catch {
    // Ignore storage write errors on constrained devices
  }
}

function sanitizePersistedData(p: any, fallbackDarkMode: boolean, strict = false) {
  const bookmarkSet = new Set<string>();
  const bookmarks: string[] = [];
  if (Array.isArray(p.bookmarks)) {
    for (const b of p.bookmarks) {
      if (
        typeof b === 'string' &&
        (strict ? isStableBankQid(b) : isTrackableBankQid(b)) &&
        !bookmarkSet.has(b)
      ) {
        bookmarkSet.add(b);
        bookmarks.push(b);
        if (bookmarks.length >= MAX_SAVED_KEYS) break;
      }
    }
  }
  const caBookmarkSet = new Set<string>();
  const caBookmarks: string[] = [];
  if (Array.isArray(p.caBookmarks)) {
    for (const key of p.caBookmarks) {
      if (typeof key === 'string' && key.length > 0 && key.length <= 260 && !caBookmarkSet.has(key)) {
        caBookmarkSet.add(key);
        caBookmarks.push(key);
        if (caBookmarks.length >= 500) break;
      }
    }
  }
  const mistakes: Record<string, MistakeEntry> = {};
  let mistakeCount = 0;
  if (p.mistakes && typeof p.mistakes === 'object' && !Array.isArray(p.mistakes)) {
    for (const [k, v] of Object.entries(p.mistakes as Record<string, any>)) {
      if (mistakeCount >= MAX_SAVED_KEYS) break;
      if (
        (strict ? isStableBankQid(k) : isTrackableBankQid(k)) &&
        v &&
        typeof v.count === 'number' &&
        Number.isFinite(v.count) &&
        v.count > 0
      ) {
        const lastWrong = typeof v.lastWrong === 'number' && Number.isFinite(v.lastWrong) && v.lastWrong >= 0 ? v.lastWrong : 0;
        const entry: MistakeEntry = { count: Math.min(1000, Math.floor(v.count)), lastWrong };
        if (typeof v.intervalDays === 'number' && Number.isFinite(v.intervalDays) && v.intervalDays > 0) {
          entry.intervalDays = Math.min(365, Math.floor(v.intervalDays));
        }
        if (typeof v.nextReviewAt === 'number' && Number.isFinite(v.nextReviewAt) && v.nextReviewAt > 0) {
          entry.nextReviewAt = v.nextReviewAt;
        }
        if (typeof v.reps === 'number' && Number.isFinite(v.reps) && v.reps >= 0) {
          entry.reps = Math.min(100, Math.floor(v.reps));
        }
        mistakes[k] = entry;
        mistakeCount++;
      }
    }
  }
  const completedSets: Record<string, true> = {};
  let completedCount = 0;
  if (p.completedSets && typeof p.completedSets === 'object' && !Array.isArray(p.completedSets)) {
    for (const [k, v] of Object.entries(p.completedSets as Record<string, any>)) {
      if (completedCount >= MAX_SAVED_KEYS) break;
      if (v && isValidSetKeyForMode(k, strict)) {
        completedSets[k] = true;
        completedCount++;
      }
    }
  }
  const dormantCompletedSets: Record<string, true> = {};
  let dormantCount = 0;
  if (
    p.dormantCompletedSets &&
    typeof p.dormantCompletedSets === 'object' &&
    !Array.isArray(p.dormantCompletedSets)
  ) {
    for (const [k, v] of Object.entries(p.dormantCompletedSets as Record<string, any>)) {
      if (dormantCount >= MAX_SAVED_KEYS) break;
      if (v && isValidDormantSetKeyForMode(k, strict)) {
        dormantCompletedSets[k] = true;
        dormantCount++;
      }
    }
  }
  const rawStreak = typeof p.streak === 'number' && Number.isFinite(p.streak) ? Math.floor(p.streak) : 0;
  const rawPoints = readStoredPoints(p);
  const rawFontScale: FontScaleMode =
    p.fontScale === 'compact' || p.fontScale === 'large' ? p.fontScale : 'normal';
  return {
    darkMode: typeof p.darkMode === 'boolean' ? p.darkMode : fallbackDarkMode,
    fontScale: rawFontScale,
    shuffleQuestions: typeof p.shuffleQuestions === 'boolean' ? p.shuffleQuestions : true,
    shuffleOptions: typeof p.shuffleOptions === 'boolean' ? p.shuffleOptions : true,
    bookmarks,
    caBookmarks,
    mistakes,
    completedSets,
    dormantCompletedSets,
    streak: Math.max(0, Math.min(100_000, rawStreak)),
    lastStreakDate: isValidISODate(p.lastStreakDate) ? p.lastStreakDate : null,
    points: rawPoints,
    rewardedAttempts: sanitizeRewardedAttempts(p.rewardedAttempts),
    dailyQuizDone: isValidISODate(p.dailyQuizDone) ? p.dailyQuizDone : null,
    chapterStats: sanitizeChapterStats(p.chapterStats),
    quizHistory: sanitizeQuizHistory(p.quizHistory),
    examHistory: sanitizeExamHistory(p.examHistory),
    cbatHistory: sanitizeCbatHistory(p.cbatHistory),
    examProfile: sanitizeExamProfile(p.examProfile),
    focusDone: sanitizeFocusDone(p.focusDone),
    studyRecords: sanitizeStudyRecords(p.studyRecords),
    studyLog: sanitizeStudyLog(p.studyLog),
    studyPicks: sanitizeStudyPicks(p.studyPicks),
    studyDailyTarget: sanitizeStudyTarget(p.studyDailyTarget),
    gkCards: sanitizeGkCards(p.gkCards),
    gkNewCursor: sanitizeGkCursor(p.gkNewCursor),
    gkNewSeen: sanitizeGkNewSeen(p.gkNewSeen),
    gkSettings: sanitizeGkSettings(p.gkSettings),
    gkSession: sanitizeGkSession(p.gkSession),
    notificationHistory: sanitizeNotificationHistory(p.notificationHistory),
  };
}

function arraysEqual(a: (number | null)[], b: (number | null)[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function activeQuizEquals(a: ActiveQuiz | null, b: ActiveQuiz | null): boolean {
  if (!a || !b) return a === b;
  return (
    a.mode === b.mode &&
    a.label === b.label &&
    a.setKey === b.setKey &&
    a.timeLimitSec === b.timeLimitSec &&
    a.startedAt === b.startedAt &&
    a.questions.length === b.questions.length &&
    a.questions.every((q, i) => q === b.questions[i]) &&
    a.qids.length === b.qids.length &&
    a.qids.every((q, i) => q === b.qids[i]) &&
    arraysEqual(a.answers, b.answers)
  );
}

/**
 * A study key is actionable only if well-formed and present in the content
 * catalogue: `apt:subjectId|chapterId` for aptitude, `topicId|chapterId` for
 * bank topics (including English).
 */
function isStudyKeyInCatalogue(key: string): boolean {
  if (!isValidStudyKey(key)) return false;
  if (key.startsWith('apt:')) {
    const rest = key.slice(4);
    const sep = rest.indexOf('|');
    if (sep <= 0) return false;
    return !!getAptitudeChapter(rest.slice(0, sep), rest.slice(sep + 1));
  }
  const sep = key.indexOf('|');
  if (sep <= 0) return false;
  return !!getChapter(key.slice(0, sep), key.slice(sep + 1));
}

/**
 * Streak fields to merge into an action's state update: any successful study
 * activity keeps the daily streak alive (once per local day).
 */
function streakPatch(s: {
  streak: number;
  lastStreakDate: string | null;
}): Partial<Pick<AppState, 'streak' | 'lastStreakDate'>> {
  const next = nextDailyStreak(s.streak, s.lastStreakDate, getTodayISO());
  return next.counted ? { streak: next.streak, lastStreakDate: next.lastActiveDate } : {};
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      darkMode: false,
      fontScale: 'normal',
      shuffleQuestions: true,
      shuffleOptions: true,
      bookmarks: [],
      caBookmarks: [],
      mistakes: {},
      completedSets: {},
      dormantCompletedSets: {},
      streak: 0,
      lastStreakDate: null,
      points: 0,
      rewardedAttempts: {},
      dailyQuizDone: null,
      activeQuiz: null,
      mockDraft: readMockDraftFromStorage(),
      chapterStats: {},
      quizHistory: [],
      examHistory: [],
      cbatHistory: [],
      examProfile: { ...DEFAULT_EXAM_PROFILE },
      focusDone: {},
      studyRecords: {},
      studyLog: {},
      studyPicks: {},
      studyDailyTarget: 5,
      gkCards: {},
      gkNewCursor: null,
      gkNewSeen: {},
      gkSettings: { ...DEFAULT_GK_SETTINGS },
      gkSession: null,
      notificationHistory: [],

      toggleDarkMode: () => set(s => ({ darkMode: !s.darkMode })),
      setFontScale: (mode) => set({ fontScale: mode }),
      toggleShuffleQuestions: () => set(s => ({ shuffleQuestions: !s.shuffleQuestions })),
      toggleShuffleOptions: () => set(s => ({ shuffleOptions: !s.shuffleOptions })),

      toggleBookmark: (qid) =>
        set(s => {
          if (!isTrackableBankQid(qid)) return s;
          return {
            bookmarks: s.bookmarks.includes(qid)
              ? s.bookmarks.filter(x => x !== qid)
              : [...s.bookmarks, qid],
          };
        }),

      removeBookmark: (qid) =>
        set(s => {
          if (!isTrackableBankQid(qid)) return s;
          if (!s.bookmarks.includes(qid)) return s;
          return { bookmarks: s.bookmarks.filter(x => x !== qid) };
        }),

      toggleCaBookmark: (cardKey) =>
        set(s => ({
          caBookmarks: s.caBookmarks.includes(cardKey)
            ? s.caBookmarks.filter(x => x !== cardKey)
            : [cardKey, ...s.caBookmarks].slice(0, 500),
        })),

      saveMockDraft: (draft) => {
        writeMockDraftToStorage(draft);
        set({ mockDraft: draft });
      },
      clearMockDraft: () => {
        writeMockDraftToStorage(null);
        set({ mockDraft: null });
      },

      recordMistake: (qid) =>
        set(s => {
          if (!isTrackableBankQid(qid)) return s;
          const now = Date.now();
          return {
            mistakes: {
              ...s.mistakes,
              [qid]: {
                count: (s.mistakes[qid]?.count ?? 0) + 1,
                lastWrong: now,
                intervalDays: 1,
                nextReviewAt: now + 86_400_000,
                reps: 0,
              },
            },
          };
        }),

      recordMistakes: (qids) =>
        set(s => {
          if (qids.length === 0) return s;
          const now = Date.now();
          const seen = new Set<string>();
          let next: Record<string, MistakeEntry> | null = null;
          for (const qid of qids) {
            if (!isTrackableBankQid(qid) || seen.has(qid)) continue;
            seen.add(qid);
            if (!next) next = { ...s.mistakes };
            if (Object.keys(next).length >= MAX_SAVED_KEYS && !next[qid]) continue;
            next[qid] = {
              count: (next[qid]?.count ?? 0) + 1,
              lastWrong: now,
              intervalDays: 1,
              nextReviewAt: now + 86_400_000,
              reps: 0,
            };
          }
          return next ? { mistakes: next } : s;
        }),

      removeMistake: (qid) =>
        set(s => {
          if (!s.mistakes[qid]) return s;
          const mistakes = { ...s.mistakes };
          delete mistakes[qid];
          return { mistakes };
        }),

      removeMistakes: (qids) =>
        set(s => {
          if (qids.length === 0) return s;
          const mistakes = { ...s.mistakes };
          let changed = false;
          for (const qid of qids) {
            if (mistakes[qid]) {
              delete mistakes[qid];
              changed = true;
            }
          }
          return changed ? { mistakes } : s;
        }),

      startQuiz: (topicId, chapterId, setIndex) => {
        const chapter = getChapter(topicId, chapterId);
        if (!chapter) return false;
        const sets = buildChapterSetKeys(`${topicId}|${chapterId}`, chapter.questions);
        const chapterSet = sets[setIndex];
        if (!chapterSet) return false;
        const rawQuestions = chapterSet.indices.map(i => chapter.questions[i]);
        const rawQids = chapterSet.indices.map(i => chapter.questions[i].qid ?? null);
        const { shuffleQuestions, shuffleOptions } = get();
        const { questions, qids } = shuffleQuizPayload(rawQuestions, rawQids, {
          shuffleQuestions,
          shuffleOptions,
        });
        const activeQuiz: ActiveQuiz = {
          mode: 'practice',
          label: `${chapter.name} · Set ${setIndex + 1}`,
          questions,
          qids,
          answers: Array(questions.length).fill(null),
          setKey: chapterSet.key,
          timeLimitSec: null,
          startedAt: Date.now(),
        };
        const existing = get().activeQuiz;
        if (existing && activeQuizEquals(existing, activeQuiz)) return true;
        set({ activeQuiz });
        return true;
      },

      startCustomQuiz: ({ mode, label, questions: rawQuestions, qids: rawQids, timeLimitSec }) => {
        if (rawQuestions.length === 0) return;
        const { shuffleQuestions, shuffleOptions } = get();
        const pairedQids =
          rawQids && rawQids.length === rawQuestions.length
            ? rawQids
            : Array<string | null>(rawQuestions.length).fill(null);
        const { questions, qids } = shuffleQuizPayload(rawQuestions, pairedQids, {
          shuffleQuestions,
          shuffleOptions,
        });
        set({
          activeQuiz: {
            mode,
            label,
            questions,
            qids,
            answers: Array(questions.length).fill(null),
            setKey: null,
            timeLimitSec: timeLimitSec ?? null,
            startedAt: Date.now(),
          },
        });
      },

      startDailyQuiz: (dateISO) => {
        const state = get();
        if (state.dailyQuizDone === dateISO) return false;
        const excludeEnglish = state.examProfile.activeExam === 'rrb_ntpc_sm';
        const total = countBankQuestions(excludeEnglish);
        const indices = pickDailyIndices(dateISO, total);
        if (indices.length === 0) return false;
        const entries = pickBankEntriesAtOffsets(indices, excludeEnglish);
        if (entries.length === 0) return false;
        const { questions, qids } = shuffleQuizPayload(
          entries.map(e => e.question),
          entries.map(e => e.qid),
          {
            shuffleQuestions: state.shuffleQuestions,
            shuffleOptions: state.shuffleOptions,
          }
        );
        set({
          activeQuiz: {
            mode: 'daily',
            label: 'Daily Quiz',
            questions,
            qids,
            answers: Array(questions.length).fill(null),
            setKey: null,
            timeLimitSec: DAILY_QUIZ_TIME_LIMIT_SEC,
            startedAt: Date.now(),
          },
        });
        return true;
      },

      startMarathonQuiz: (topicId) => {
        let questions: Question[];
        let qids: (string | null)[];
        let label = 'Marathon Mode';
        if (topicId) {
          const topic = getTopic(topicId);
          if (!topic) return false;
          const entries: { question: Question; qid: string | null }[] = [];
          for (const ch of topic.chapters) {
            for (let i = 0; i < ch.questions.length; i++) {
              entries.push({ question: ch.questions[i], qid: ch.questions[i].qid ?? null });
            }
          }
          if (entries.length === 0) return false;
          label = `Marathon · ${topic.name}`;
          const seed = (Date.now() ^ hashString(label)) >>> 0;
          const picked = seededIndices(entries.length, 60, seed);
          questions = picked.map(i => entries[i].question);
          qids = picked.map(i => entries[i].qid);
        } else {
          const excludeEnglish = get().examProfile.activeExam === 'rrb_ntpc_sm';
          const total = countBankQuestions(excludeEnglish);
          if (total === 0) return false;
          const seed = (Date.now() ^ hashString(label)) >>> 0;
          const picked = seededIndices(total, 60, seed);
          const entries = pickBankEntriesAtOffsets(picked, excludeEnglish);
          if (entries.length === 0) return false;
          questions = entries.map(e => e.question);
          qids = entries.map(e => e.qid);
        }
        const { shuffleOptions } = get();
        const shuffled = shuffleQuizPayload(questions, qids, {
          shuffleQuestions: false, // already randomly sampled
          shuffleOptions,
        });
        set({
          activeQuiz: {
            mode: 'marathon',
            label,
            questions: shuffled.questions,
            qids: shuffled.qids,
            answers: Array(shuffled.questions.length).fill(null),
            setKey: null,
            timeLimitSec: 5 * 60,
            startedAt: Date.now(),
          },
        });
        return true;
      },

      answerQuestion: (index, answer) => {
        set(s => {
          const quiz = s.activeQuiz;
          if (!quiz) return s;
          if (index < 0 || index >= quiz.questions.length) return s;
          if (quiz.answers[index] !== null) return s; // answer once; no double-counting
          const answers = [...quiz.answers];
          answers[index] = answer;
          const qid = quiz.qids[index];
          let mistakes = s.mistakes;
          if (qid && isTrackableBankQid(qid) && answer !== quiz.questions[index].answer) {
            const prev = mistakes[qid];
            const now = Date.now();
            mistakes = {
              ...mistakes,
              [qid]: {
                count: (prev?.count ?? 0) + 1,
                lastWrong: now,
                intervalDays: 1,
                nextReviewAt: now + 86_400_000,
                reps: 0,
              },
            };
          }
          return { activeQuiz: { ...quiz, answers }, mistakes };
        });
      },

      finishQuiz: () => {
        const state = get();
        const quiz = state.activeQuiz;
        if (!quiz) return null;

        const rewardGate = evaluateRewardGate(quiz.mode, quiz.qids, state.rewardedAttempts);
        const alreadyCompleted =
          (quiz.mode === 'practice' && !!quiz.setKey && !!state.completedSets[quiz.setKey]) ||
          rewardGate.repeatBlocked;

        const reward = calculateSessionPoints(quiz.answers, quiz.questions, { alreadyCompleted });

        // Atomic with the balance below: the key is recorded in the same set().
        const rewardedAttempts = rewardGate.shouldRecord && rewardGate.attemptKey
          ? { ...state.rewardedAttempts, [rewardGate.attemptKey]: true as const }
          : state.rewardedAttempts;

        const correctQids: string[] = [];
        const wrongQids: string[] = [];
        quiz.questions.forEach((q, i) => {
          const answer = quiz.answers[i];
          const qid = quiz.qids[i];
          if (answer == null || !qid) return;
          if (answer === q.answer) correctQids.push(qid);
          else wrongQids.push(qid);
        });

        const now = Date.now();
        let timeSpent = Math.max(0, Math.floor((now - quiz.startedAt) / 1000));
        if (quiz.timeLimitSec != null) {
          timeSpent = Math.min(timeSpent, quiz.timeLimitSec);
        }

        let completedSets = state.completedSets;
        if (quiz.mode === 'practice' && quiz.setKey && !alreadyCompleted) {
          completedSets = { ...completedSets, [quiz.setKey]: true };
        }

        let dailyQuizDone = state.dailyQuizDone;
        if (quiz.mode === 'daily') {
          const today = getTodayISO();
          if (dailyQuizDone !== today) dailyQuizDone = today;
        }

        const chapterStats = applyQuizToChapterStats(
          state.chapterStats,
          quiz.questions,
          quiz.answers,
          quiz.qids,
          now
        );
        const quizEntry: QuizHistoryEntry = {
          at: now,
          mode: quiz.mode,
          label: quiz.label,
          total: reward.total,
          correct: reward.correct,
          wrong: reward.wrong,
          skipped: reward.skipped,
          accuracy: reward.accuracy,
          timeSpent,
        };
        const quizHistory = [quizEntry, ...state.quizHistory].slice(0, MAX_QUIZ_HISTORY);

        // Advance spaced-repetition intervals for saved mistakes answered correctly in this session.
        let mistakes = state.mistakes;
        let mistakesChanged = false;
        for (const qid of correctQids) {
          const prev = mistakes[qid];
          if (!prev) continue;
          if (!mistakesChanged) {
            mistakes = { ...mistakes };
            mistakesChanged = true;
          }
          const nextReps = (prev.reps ?? 0) + 1;
          const intervalDays =
            SRS_INTERVALS_DAYS[Math.min(nextReps - 1, SRS_INTERVALS_DAYS.length - 1)];
          mistakes[qid] = {
            ...prev,
            reps: nextReps,
            intervalDays,
            nextReviewAt: now + intervalDays * 86_400_000,
          };
        }

        set({
          points: state.points + reward.points,
          completedSets,
          rewardedAttempts,
          dailyQuizDone,
          activeQuiz: null,
          chapterStats,
          quizHistory,
          ...streakPatch(state),
          ...(mistakesChanged ? { mistakes } : {}),
        });

        if (quiz.mode === 'practice' && quiz.setKey && !alreadyCompleted) {
          get().logNotificationEvent(
            'activity-completed',
            'Practice set completed',
            quiz.label,
            '/study/tracker'
          );
        }

        return {
          mode: quiz.mode,
          points: reward.points,
          accuracy: reward.accuracy,
          correct: reward.correct,
          wrong: reward.wrong,
          skipped: reward.skipped,
          total: reward.total,
          maxStreak: reward.maxStreak,
          timeSpent,
          breakdown: reward.breakdown,
          alreadyCompleted,
          correctQids,
          wrongQids,
        };
      },

      clearActiveQuiz: () => set({ activeQuiz: null }),

      resetStreakIfNeeded: () => {
        const { lastStreakDate, streak } = get();
        if (streak === 0) return;
        if (!isStreakActive(streak, lastStreakDate, getTodayISO())) set({ streak: 0 });
      },

      resetAllProgress: () => {
        writeMockDraftToStorage(null);
        set({
          bookmarks: [],
          caBookmarks: [],
          mistakes: {},
          completedSets: {},
          dormantCompletedSets: {},
          streak: 0,
          lastStreakDate: null,
          points: 0,
          rewardedAttempts: {},
          dailyQuizDone: null,
          activeQuiz: null,
          mockDraft: null,
          chapterStats: {},
          quizHistory: [],
          examHistory: [],
          cbatHistory: [],
          focusDone: {},
          studyRecords: {},
          studyLog: {},
          studyPicks: {},
          gkCards: {},
          gkNewCursor: null,
          gkNewSeen: {},
          gkSettings: { ...DEFAULT_GK_SETTINGS },
          gkSession: null,
          notificationHistory: [],
          // examProfile is a user preference (exam date, minutes, targets, activeExam) and is kept.
        });
        mmkv.remove('ca_cache');
        mmkv.remove('ca_cache_ts');
      },

      recordExamResult: (input) =>
        set(s => {
          const at = typeof input.at === 'number' && input.at > 0 ? input.at : Date.now();
          const raw = {
            ...input,
            at,
            id: input.id ?? `exam_${at}_${s.examHistory.length}`,
          };
          const clean = sanitizeExamHistory([raw])[0];
          if (!clean) return s;
          return {
            examHistory: [clean, ...s.examHistory].slice(0, MAX_EXAM_HISTORY),
            ...streakPatch(s),
          };
        }),

      recordCbatResult: (input) =>
        set(s => {
          const at = typeof input.at === 'number' && input.at > 0 ? input.at : Date.now();
          const raw = {
            ...input,
            at,
            id: input.id ?? `cbat_${at}_${s.cbatHistory.length}`,
          };
          const clean = sanitizeCbatHistory([raw])[0];
          if (!clean) return s;
          return {
            cbatHistory: [clean, ...s.cbatHistory].slice(0, MAX_CBAT_HISTORY),
            ...streakPatch(s),
          };
        }),

      recordAptitudeResult: (subjectId, chapterId, correct, total) =>
        set(s => {
          const chapterStats = applyAptitudeToChapterStats(
            s.chapterStats,
            subjectId,
            chapterId,
            correct,
            total,
            Date.now()
          );
          return chapterStats === s.chapterStats ? s : { chapterStats, ...streakPatch(s) };
        }),

      setExamProfile: (patch) =>
        set(s => {
          const merged: ExamProfile = { ...s.examProfile };
          if (patch.examDate !== undefined) merged.examDate = patch.examDate;
          if (patch.dailyMinutes !== undefined) merged.dailyMinutes = patch.dailyMinutes;
          if (patch.sscTarget !== undefined) {
            merged.sscTarget = patch.sscTarget;
            merged.targetScore = patch.sscTarget;
          } else if (patch.targetScore !== undefined) {
            merged.targetScore = patch.targetScore;
            merged.sscTarget = patch.targetScore;
          }
          if (patch.rrbCbt1Target !== undefined) merged.rrbCbt1Target = patch.rrbCbt1Target;
          if (patch.rrbCbt2Target !== undefined) merged.rrbCbt2Target = patch.rrbCbt2Target;
          if (patch.activeExam !== undefined) merged.activeExam = patch.activeExam;
          return { examProfile: sanitizeExamProfile(merged) };
        }),

      toggleFocusTask: (dateISO, taskId) =>
        set(s => {
          if (!isValidISODate(dateISO) || typeof taskId !== 'string' || taskId.length === 0) return s;
          const cur = s.focusDone[dateISO] ?? [];
          const exists = cur.includes(taskId);
          const nextList = exists ? cur.filter(id => id !== taskId) : [...cur, taskId].slice(-12);
          const next: FocusDoneMap = { ...s.focusDone };
          if (nextList.length > 0) next[dateISO] = nextList;
          else delete next[dateISO];
          // Keep only the 21 most recent dates.
          const pruned: FocusDoneMap = {};
          for (const key of Object.keys(next).sort().slice(-21)) {
            pruned[key] = next[key];
          }
          return { focusDone: pruned };
        }),

      markStudyStudied: (key) =>
        set(s => {
          if (!isStudyKeyInCatalogue(key)) return s;
          const today = getTodayISO();
          if (s.studyRecords[key]) return s;
          if (loggedToday(s.studyLog, today, key)) return s;
          return {
            studyRecords: { ...s.studyRecords, [key]: markStudied(today) },
            studyLog: appendStudyLog(s.studyLog, today, {
              key,
              kind: 'study',
              at: Date.now(),
              prevRecord: null,
            }),
            ...streakPatch(s),
          };
        }),

      markStudyRevised: (key) =>
        set(s => {
          if (!isStudyKeyInCatalogue(key)) return s;
          const today = getTodayISO();
          const record = s.studyRecords[key];
          if (!record) return s;
          if (loggedToday(s.studyLog, today, key)) return s;
          return {
            studyRecords: { ...s.studyRecords, [key]: markRevised(record, today) },
            studyLog: appendStudyLog(s.studyLog, today, {
              key,
              kind: 'revise',
              at: Date.now(),
              prevRecord: record,
            }),
            ...streakPatch(s),
          };
        }),

      resetStudyItem: (key) =>
        set(s => {
          if (!s.studyRecords[key] && !loggedToday(s.studyLog, getTodayISO(), key)) return s;
          const studyRecords = { ...s.studyRecords };
          delete studyRecords[key];
          return {
            studyRecords,
            studyLog: removeItemFromDayLog(s.studyLog, getTodayISO(), key),
          };
        }),

      undoStudyToday: (key, todayISO) =>
        set(s => {
          const today = todayISO ?? getTodayISO();
          const result = undoStudyMark(s.studyRecords, s.studyLog, today, key);
          if (!result.undone) return s;
          return { studyRecords: result.records, studyLog: result.log };
        }),

      addStudyPick: (key) =>
        set(s => {
          if (!isStudyKeyInCatalogue(key)) return s;
          const today = getTodayISO();
          const current = s.studyPicks[today] ?? [];
          if (current.includes(key) || current.length >= 20) return s;
          return { studyPicks: { ...s.studyPicks, [today]: [...current, key] } };
        }),

      removeStudyPick: (key) =>
        set(s => {
          const today = getTodayISO();
          const current = s.studyPicks[today];
          if (!current || !current.includes(key)) return s;
          const next = current.filter(k => k !== key);
          const studyPicks = { ...s.studyPicks };
          if (next.length === 0) delete studyPicks[today];
          else studyPicks[today] = next;
          return { studyPicks };
        }),

      setStudyDailyTarget: (target) => set({ studyDailyTarget: sanitizeStudyTarget(target) }),

      setGkSettings: (patch) =>
        set(s => ({ gkSettings: sanitizeGkSettings({ ...s.gkSettings, ...patch }) })),

      startGkSession: (todayISO, nowMs, force = false) => {
        const s = get();
        if (!force && isGkSessionResumable(s.gkSession)) return;
        const activeExam = s.examProfile.activeExam;
        const dueQids = dueGkQidsForExam(s.gkCards, nowMs, activeExam);
        const dueBatch = dueQids.slice(0, s.gkSettings.sessionBatchSize);
        const newSlots = Math.max(0, s.gkSettings.sessionBatchSize - dueBatch.length);
        const newLimit = Math.min(
          newGkRemaining(s.gkSettings, s.gkNewSeen[todayISO] ?? 0),
          newSlots
        );
        const scan = takeNewCards({
          cursor: s.gkNewCursor,
          limit: newLimit,
          isKnown: qid => !!s.gkCards[qid],
          // One shared visibility rule; over-fetch so filtered pages still fill.
          fetchAfter: (c, n) =>
            getOnelinerCardsAfter(c, n + 8).filter(card =>
              isGkSubjectVisible(card.subjectId, activeExam)
            ),
        });
        const dueMap = getOnelinerCardsByQids(dueBatch);
        const cards = [...dueBatch.map(qid => dueMap.get(qid)), ...scan.picked].filter(
          (card): card is OnelinerCard => !!card && isGkSubjectVisible(card.subjectId, activeExam)
        );
        set({
          ...(scan.committedCursor !== s.gkNewCursor ? { gkNewCursor: scan.committedCursor } : {}),
          gkSession:
            cards.length > 0
              ? {
                  cards: cards.map(card => ({
                    qid: card.qid,
                    q: card.q,
                    a: card.a,
                    subjectId: card.subjectId,
                    chapterId: card.chapterId,
                    chapterTitle: card.chapterTitle,
                  })),
                  index: 0,
                  revealed: false,
                  grades: { again: 0, hard: 0, good: 0, easy: 0 },
                  dueCount: dueQids.length,
                  newCount: scan.picked.length,
                  startedAt: nowMs,
                  updatedAt: nowMs,
                }
              : null,
        });
      },

      revealGkAnswer: () =>
        set(s =>
          s.gkSession && !s.gkSession.revealed
            ? { gkSession: { ...s.gkSession, revealed: true, updatedAt: Date.now() } }
            : s
        ),

      gradeGkSessionCard: (grade) => {
        const session = get().gkSession;
        if (!session || session.index >= session.cards.length) return;
        set(s => {
          const active = s.gkSession;
          if (!active || active.index >= active.cards.length) return s;
          const card = active.cards[active.index];
          if (!isGkCardId(card.qid)) return s;
          const isNewCard = !s.gkCards[card.qid];
          const now = Date.now();
          const next = gradeGkCardPure(
            s.gkCards[card.qid],
            grade,
            now,
            s.gkSettings.againDelayMinutes
          );
          const today = getTodayISO();
          return {
            gkCards: { ...s.gkCards, [card.qid]: { ...next, subjectId: card.subjectId } },
            ...(isNewCard
              ? { gkNewSeen: { ...s.gkNewSeen, [today]: (s.gkNewSeen[today] ?? 0) + 1 } }
              : {}),
            gkSession: {
              ...active,
              index: active.index + 1,
              revealed: false,
              grades: { ...active.grades, [grade]: active.grades[grade] + 1 },
              updatedAt: now,
            },
          };
        });
        if (session.index + 1 >= session.cards.length) {
          get().logNotificationEvent(
            'activity-completed',
            'GK Recall batch completed',
            `${session.cards.length} card${session.cards.length === 1 ? '' : 's'} reviewed`,
            '/study/gk-recall'
          );
        }
      },

      logNotificationEvent: (kind, title, detail, route) =>
        set(s => {
          const at = Date.now();
          const event: NotificationEvent = {
            id: `ntf_${at}_${s.notificationHistory.length}`,
            at,
            kind,
            title,
            ...(detail ? { detail } : {}),
            ...(route ? { route } : {}),
          };
          return {
            notificationHistory: sanitizeNotificationHistory([event, ...s.notificationHistory]),
          };
        }),

      clearNotificationHistory: () => set({ notificationHistory: [] }),

      exportProgressJson: () => {
        const s = get();
        return JSON.stringify(
          {
            app: 'ssc-mock',
            version: 1,
            exportedAt: new Date().toISOString(),
            data: {
              darkMode: s.darkMode,
              fontScale: s.fontScale,
              shuffleQuestions: s.shuffleQuestions,
              shuffleOptions: s.shuffleOptions,
              bookmarks: s.bookmarks.filter(x => typeof x === 'string'),
              caBookmarks: s.caBookmarks,
              mistakes: s.mistakes,
              completedSets: s.completedSets,
              dormantCompletedSets: s.dormantCompletedSets,
              streak: s.streak,
              lastStreakDate: s.lastStreakDate,
              points: s.points,
              rewardedAttempts: s.rewardedAttempts,
              dailyQuizDone: s.dailyQuizDone,
              chapterStats: s.chapterStats,
              quizHistory: s.quizHistory,
              examHistory: s.examHistory,
              cbatHistory: s.cbatHistory,
              examProfile: s.examProfile,
              focusDone: s.focusDone,
              studyRecords: s.studyRecords,
              studyLog: s.studyLog,
              studyPicks: s.studyPicks,
              studyDailyTarget: s.studyDailyTarget,
              gkCards: s.gkCards,
              gkNewCursor: s.gkNewCursor,
              gkNewSeen: s.gkNewSeen,
              gkSettings: s.gkSettings,
              gkSession: s.gkSession,
              notificationHistory: s.notificationHistory,
            },
          },
          null,
          2
        );
      },

      importProgressJson: (raw) => {
        try {
          const trimmed = raw.trim();
          if (trimmed.length > MAX_BACKUP_BYTES) {
            return { ok: false, error: 'Backup JSON is too large (max 5 MB).' };
          }
          const parsed = parseBackup(trimmed, {
            schemaVersion: contentManifest.schemaVersion,
            contentRelease: contentManifest.contentRelease,
          });
          if (!parsed.ok) return { ok: false, error: parsed.error };
          const payload: any = parsed.payload;
          if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            return { ok: false, error: 'Backup JSON must be an object exported from SSC Mock.' };
          }
          const knownKeys = [
            'fontScale',
            'bookmarks',
            'caBookmarks',
            'mistakes',
            'completedSets',
            'dormantCompletedSets',
            'streak',
            'points',
            'rewardedAttempts',
            'coins',
            'chapterStats',
            'quizHistory',
            'examHistory',
            'cbatHistory',
            'examProfile',
            'focusDone',
            'studyRecords',
            'studyLog',
            'studyPicks',
            'studyDailyTarget',
            'gkCards',
            'gkNewCursor',
            'gkNewSeen',
            'gkSettings',
            'gkSession',
            'notificationHistory',
          ];
          if (!knownKeys.some(k => k in payload)) {
            return { ok: false, error: 'No recognizable progress fields were found in this JSON.' };
          }
          // Resolve legacy qids/set keys through the content DB before strict validation.
          const migrated = migratePersistedState(payload, getDbProgressResolver());
          if (!migrated.ok) {
            return {
              ok: false,
              error: `Backup progress could not be matched to the current content: ${migrated.errors
                .slice(0, 3)
                .join('; ')}`,
            };
          }
          const strict = validateStrictState(migrated.value);
          if (!strict.ok) {
            return {
              ok: false,
              error: `Backup progress failed validation: ${strict.errors.slice(0, 3).join('; ')}`,
            };
          }
          const clean = sanitizePersistedData(migrated.value, get().darkMode, true);
          set({ ...clean, activeQuiz: null });
          const dormant = Object.keys(clean.dormantCompletedSets).length;
          return {
            ok: true,
            summary: `Restored ${clean.points} points, ${clean.streak}-day streak, ${clean.bookmarks.length} bookmarks, ${Object.keys(clean.mistakes).length} mistakes, and ${Object.keys(clean.completedSets).length} completed sets${
              dormant > 0 ? ` (${dormant} unmatched old set keys preserved)` : ''
            }.`,
          };
        } catch {
          return { ok: false, error: 'Invalid JSON. Paste the full backup text exactly as exported.' };
        }
      },
    }),
    {
      name: 'app-store',
      storage: createJSONStorage(() => ({
        getItem: (k) => mmkv.getString(k) ?? null,
        setItem: (k, v) => mmkv.set(k, v),
        removeItem: (k) => {
          mmkv.remove(k);
        },
      })),
      partialize: (s) => ({
        darkMode: s.darkMode,
        fontScale: s.fontScale,
        shuffleQuestions: s.shuffleQuestions,
        shuffleOptions: s.shuffleOptions,
        bookmarks: s.bookmarks.filter(x => typeof x === 'string'),
        caBookmarks: s.caBookmarks,
        mistakes: s.mistakes,
        completedSets: s.completedSets,
        dormantCompletedSets: s.dormantCompletedSets,
        streak: s.streak,
        lastStreakDate: s.lastStreakDate,
        points: s.points,
        rewardedAttempts: s.rewardedAttempts,
        dailyQuizDone: s.dailyQuizDone,
        chapterStats: s.chapterStats,
        quizHistory: s.quizHistory,
        examHistory: s.examHistory,
        cbatHistory: s.cbatHistory,
        examProfile: s.examProfile,
        focusDone: s.focusDone,
        studyRecords: s.studyRecords,
        studyLog: s.studyLog,
        studyPicks: s.studyPicks,
        studyDailyTarget: s.studyDailyTarget,
        gkCards: s.gkCards,
        gkNewCursor: s.gkNewCursor,
        gkNewSeen: s.gkNewSeen,
        gkSettings: s.gkSettings,
        gkSession: s.gkSession,
        notificationHistory: s.notificationHistory,
      }),
      merge: (persisted, current) => {
        const p: any = persisted && typeof persisted === 'object' ? persisted : {};
        return {
          ...current,
          ...sanitizePersistedData(p, current.darkMode, isMigrationComplete(syncStorage)),
          mockDraft: readMockDraftFromStorage(),
          activeQuiz: null,
        };
      },
    }
  )
);
