import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkv } from '../lib/storage';
import { Question, countBankQuestions, getChapter, getTopic, makeQid, pickBankEntriesAtOffsets } from '../lib/data';
import { buildSets, calculateSessionCoins, CoinBreakdownItem, pickDailyIndices } from '../lib/mechanics';
import { getTodayISO, getYesterdayISO, hashString, seededIndices } from '../lib/utils';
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

export interface MistakeEntry {
  count: number;
  lastWrong: number;
}

export type QuizMode = 'practice' | 'daily' | 'marathon' | 'retest' | 'bookmarks' | 'smart';

export interface ActiveQuiz {
  mode: QuizMode;
  label: string;
  questions: Question[];
  /** Bank qids for bookmarks/mistakes (null when a question is not from the bank). */
  qids: (string | null)[];
  answers: (number | null)[];
  /** Completion key for practice sets (`ceK_{topic}_{chapter}_set{n}`). */
  setKey: string | null;
  timeLimitSec: number | null;
  startedAt: number;
}

export interface FinishResult {
  mode: QuizMode;
  coins: number;
  accuracy: number;
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
  maxStreak: number;
  timeSpent: number;
  breakdown: CoinBreakdownItem[];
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
  bookmarks: string[];
  mistakes: Record<string, MistakeEntry>;
  completedSets: Record<string, true>;
  streak: number;
  lastStreakDate: string | null;
  coins: number;
  dailyQuizDone: string | null;
  activeQuiz: ActiveQuiz | null;
  // --- Phase 2: local performance tracking (Improve hub) ---
  /** Keyed by `topicId|chapterId` (bank) or `apt:subjectId|chapterId` (aptitude). */
  chapterStats: Record<string, ChapterStat>;
  quizHistory: QuizHistoryEntry[];
  examHistory: ExamHistoryEntry[];
  cbatHistory: CbatHistoryEntry[];
  examProfile: ExamProfile;
  /** dateISO -> completed Today's Focus task ids. */
  focusDone: FocusDoneMap;

  toggleDarkMode: () => void;
  toggleBookmark: (qid: string) => void;
  removeBookmark: (qid: string) => void;
  recordMistake: (qid: string) => void;
  removeMistake: (qid: string) => void;
  removeMistakes: (qids: string[]) => void;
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
  /** Serialize persisted progress for local JSON backup. */
  exportProgressJson: () => string;
  /** Validate and restore progress from a JSON backup string. */
  importProgressJson: (raw: string) => { ok: true; summary: string } | { ok: false; error: string };
}

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const MAX_SAVED_KEYS = 5_000;

function sanitizePersistedData(p: any, fallbackDarkMode: boolean) {
  const bookmarkSet = new Set<string>();
  const bookmarks: string[] = [];
  if (Array.isArray(p.bookmarks)) {
    for (const b of p.bookmarks) {
      if (typeof b === 'string' && b.length <= 160 && b.split('|').length === 3 && !bookmarkSet.has(b)) {
        bookmarkSet.add(b);
        bookmarks.push(b);
        if (bookmarks.length >= MAX_SAVED_KEYS) break;
      }
    }
  }
  const mistakes: Record<string, MistakeEntry> = {};
  let mistakeCount = 0;
  if (p.mistakes && typeof p.mistakes === 'object' && !Array.isArray(p.mistakes)) {
    for (const [k, v] of Object.entries(p.mistakes as Record<string, any>)) {
      if (mistakeCount >= MAX_SAVED_KEYS) break;
      if (k.length <= 160 && k.split('|').length === 3 && v && typeof v.count === 'number' && Number.isFinite(v.count) && v.count > 0) {
        const lastWrong = typeof v.lastWrong === 'number' && Number.isFinite(v.lastWrong) && v.lastWrong >= 0 ? v.lastWrong : 0;
        mistakes[k] = { count: Math.min(1000, Math.floor(v.count)), lastWrong };
        mistakeCount++;
      }
    }
  }
  const completedSets: Record<string, true> = {};
  let completedCount = 0;
  if (p.completedSets && typeof p.completedSets === 'object' && !Array.isArray(p.completedSets)) {
    for (const [k, v] of Object.entries(p.completedSets as Record<string, any>)) {
      if (completedCount >= MAX_SAVED_KEYS) break;
      if (v && k.length > 0 && k.length <= 120) {
        completedSets[k] = true;
        completedCount++;
      }
    }
  }
  const rawStreak = typeof p.streak === 'number' && Number.isFinite(p.streak) ? Math.floor(p.streak) : 0;
  const rawCoins = typeof p.coins === 'number' && Number.isFinite(p.coins) ? Math.floor(p.coins) : 0;
  return {
    darkMode: typeof p.darkMode === 'boolean' ? p.darkMode : fallbackDarkMode,
    bookmarks,
    mistakes,
    completedSets,
    streak: Math.max(0, Math.min(100_000, rawStreak)),
    lastStreakDate: isValidISODate(p.lastStreakDate) ? p.lastStreakDate : null,
    coins: Math.max(-1_000_000, Math.min(100_000_000, rawCoins)),
    dailyQuizDone: isValidISODate(p.dailyQuizDone) ? p.dailyQuizDone : null,
    chapterStats: sanitizeChapterStats(p.chapterStats),
    quizHistory: sanitizeQuizHistory(p.quizHistory),
    examHistory: sanitizeExamHistory(p.examHistory),
    cbatHistory: sanitizeCbatHistory(p.cbatHistory),
    examProfile: sanitizeExamProfile(p.examProfile),
    focusDone: sanitizeFocusDone(p.focusDone),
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

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      darkMode: false,
      bookmarks: [],
      mistakes: {},
      completedSets: {},
      streak: 0,
      lastStreakDate: null,
      coins: 0,
      dailyQuizDone: null,
      activeQuiz: null,
      chapterStats: {},
      quizHistory: [],
      examHistory: [],
      cbatHistory: [],
      examProfile: { ...DEFAULT_EXAM_PROFILE },
      focusDone: {},

      toggleDarkMode: () => set(s => ({ darkMode: !s.darkMode })),

      toggleBookmark: (qid) =>
        set(s => ({
          bookmarks: s.bookmarks.includes(qid)
            ? s.bookmarks.filter(x => x !== qid)
            : [...s.bookmarks, qid],
        })),

      removeBookmark: (qid) => set(s => ({ bookmarks: s.bookmarks.filter(x => x !== qid) })),

      recordMistake: (qid) =>
        set(s => ({
          mistakes: {
            ...s.mistakes,
            [qid]: { count: (s.mistakes[qid]?.count ?? 0) + 1, lastWrong: Date.now() },
          },
        })),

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
        const sets = buildSets(chapter.questions);
        const indices = sets[setIndex];
        if (!indices) return false;
        const questions = indices.map(i => chapter.questions[i]);
        const qids = indices.map(i => makeQid(topicId, chapterId, i));
        const activeQuiz: ActiveQuiz = {
          mode: 'practice',
          label: `${chapter.name} · Set ${setIndex + 1}`,
          questions,
          qids,
          answers: Array(questions.length).fill(null),
          setKey: `ceK_${topicId}_${chapterId}_set${setIndex}`,
          timeLimitSec: null,
          startedAt: Date.now(),
        };
        const existing = get().activeQuiz;
        if (existing && activeQuizEquals(existing, activeQuiz)) return true;
        set({ activeQuiz });
        return true;
      },

      startCustomQuiz: ({ mode, label, questions, qids, timeLimitSec }) => {
        if (questions.length === 0) return;
        set({
          activeQuiz: {
            mode,
            label,
            questions,
            qids: qids && qids.length === questions.length ? qids : Array(questions.length).fill(null),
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
        const indices = pickDailyIndices(dateISO, total, 20);
        if (indices.length === 0) return false;
        const entries = pickBankEntriesAtOffsets(indices, excludeEnglish);
        if (entries.length === 0) return false;
        const questions = entries.map(e => e.question);
        const qids = entries.map(e => e.qid);
        set({
          activeQuiz: {
            mode: 'daily',
            label: 'Daily Quiz',
            questions,
            qids,
            answers: Array(questions.length).fill(null),
            setKey: null,
            timeLimitSec: 15 * 60,
            startedAt: Date.now(),
          },
        });
        return true;
      },

      startMarathonQuiz: (topicId) => {
        let questions: Question[];
        let qids: string[];
        let label = 'Marathon Mode';
        if (topicId) {
          const topic = getTopic(topicId);
          if (!topic) return false;
          const entries: { question: Question; qid: string }[] = [];
          for (const ch of topic.chapters) {
            for (let i = 0; i < ch.questions.length; i++) {
              entries.push({ question: ch.questions[i], qid: makeQid(topic.id, ch.id, i) });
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
        set({
          activeQuiz: {
            mode: 'marathon',
            label,
            questions,
            qids,
            answers: Array(questions.length).fill(null),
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
          if (qid && answer !== quiz.questions[index].answer) {
            const prev = mistakes[qid];
            mistakes = {
              ...mistakes,
              [qid]: { count: (prev?.count ?? 0) + 1, lastWrong: Date.now() },
            };
          }
          return { activeQuiz: { ...quiz, answers }, mistakes };
        });
      },

      finishQuiz: () => {
        const state = get();
        const quiz = state.activeQuiz;
        if (!quiz) return null;

        const alreadyCompleted =
          quiz.mode === 'practice' && !!quiz.setKey && !!state.completedSets[quiz.setKey];

        const reward = calculateSessionCoins(quiz.answers, quiz.questions, { alreadyCompleted });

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

        let streak = state.streak;
        let lastStreakDate = state.lastStreakDate;
        let dailyQuizDone = state.dailyQuizDone;
        if (quiz.mode === 'daily') {
          const today = getTodayISO();
          if (dailyQuizDone !== today) {
            if (lastStreakDate === today) {
              // Already counted today.
            } else if (lastStreakDate === getYesterdayISO()) {
              streak = streak + 1;
            } else {
              streak = 1;
            }
            lastStreakDate = today;
            dailyQuizDone = today;
          }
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

        set({
          coins: state.coins + reward.coins,
          completedSets,
          streak,
          lastStreakDate,
          dailyQuizDone,
          activeQuiz: null,
          chapterStats,
          quizHistory,
        });

        return {
          mode: quiz.mode,
          coins: reward.coins,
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
        if (!lastStreakDate || streak === 0) return;
        const today = getTodayISO();
        const yesterday = getYesterdayISO();
        if (lastStreakDate !== today && lastStreakDate !== yesterday) {
          set({ streak: 0 });
        }
      },

      resetAllProgress: () => {
        set({
          bookmarks: [],
          mistakes: {},
          completedSets: {},
          streak: 0,
          lastStreakDate: null,
          coins: 0,
          dailyQuizDone: null,
          activeQuiz: null,
          chapterStats: {},
          quizHistory: [],
          examHistory: [],
          cbatHistory: [],
          focusDone: {},
          // examProfile is a user preference (exam date, minutes, target, activeExam) and is kept.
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
          return { examHistory: [clean, ...s.examHistory].slice(0, MAX_EXAM_HISTORY) };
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
          return { cbatHistory: [clean, ...s.cbatHistory].slice(0, MAX_CBAT_HISTORY) };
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
          return chapterStats === s.chapterStats ? s : { chapterStats };
        }),

      setExamProfile: (patch) =>
        set(s => {
          const merged: ExamProfile = { ...s.examProfile };
          if (patch.examDate !== undefined) merged.examDate = patch.examDate;
          if (patch.dailyMinutes !== undefined) merged.dailyMinutes = patch.dailyMinutes;
          if (patch.targetScore !== undefined) merged.targetScore = patch.targetScore;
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

      exportProgressJson: () => {
        const s = get();
        return JSON.stringify(
          {
            app: 'ssc-mock',
            version: 1,
            exportedAt: new Date().toISOString(),
            data: {
              darkMode: s.darkMode,
              bookmarks: s.bookmarks.filter(x => typeof x === 'string'),
              mistakes: s.mistakes,
              completedSets: s.completedSets,
              streak: s.streak,
              lastStreakDate: s.lastStreakDate,
              coins: s.coins,
              dailyQuizDone: s.dailyQuizDone,
              chapterStats: s.chapterStats,
              quizHistory: s.quizHistory,
              examHistory: s.examHistory,
              cbatHistory: s.cbatHistory,
              examProfile: s.examProfile,
              focusDone: s.focusDone,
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
          const parsed: any = JSON.parse(trimmed);
          const payload =
            parsed && typeof parsed === 'object'
              ? parsed.data && typeof parsed.data === 'object'
                ? parsed.data
                : parsed.state && typeof parsed.state === 'object'
                  ? parsed.state
                  : parsed
              : null;
          if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            return { ok: false, error: 'Backup JSON must be an object exported from SSC Mock.' };
          }
          const knownKeys = [
            'bookmarks',
            'mistakes',
            'completedSets',
            'streak',
            'coins',
            'chapterStats',
            'quizHistory',
            'examHistory',
            'cbatHistory',
            'examProfile',
            'focusDone',
          ];
          if (!knownKeys.some(k => k in payload)) {
            return { ok: false, error: 'No recognizable progress fields were found in this JSON.' };
          }
          const clean = sanitizePersistedData(payload, get().darkMode);
          set({ ...clean, activeQuiz: null });
          return {
            ok: true,
            summary: `Restored ${clean.coins} coins, ${clean.streak}-day streak, ${clean.bookmarks.length} bookmarks, ${Object.keys(clean.mistakes).length} mistakes, and ${Object.keys(clean.completedSets).length} completed sets.`,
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
        bookmarks: s.bookmarks.filter(x => typeof x === 'string'),
        mistakes: s.mistakes,
        completedSets: s.completedSets,
        streak: s.streak,
        lastStreakDate: s.lastStreakDate,
        coins: s.coins,
        dailyQuizDone: s.dailyQuizDone,
        chapterStats: s.chapterStats,
        quizHistory: s.quizHistory,
        examHistory: s.examHistory,
        cbatHistory: s.cbatHistory,
        examProfile: s.examProfile,
        focusDone: s.focusDone,
      }),
      merge: (persisted, current) => {
        const p: any = persisted && typeof persisted === 'object' ? persisted : {};
        return {
          ...current,
          ...sanitizePersistedData(p, current.darkMode),
          activeQuiz: null,
        };
      },
    }
  )
);

/** Convenience selector: whether a practice set was already completed. */
export function setKeyFor(topicId: string, chapterId: string, setIndex: number): string {
  return `ceK_${topicId}_${chapterId}_set${setIndex}`;
}
