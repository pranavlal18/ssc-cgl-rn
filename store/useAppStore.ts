import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkv } from '../lib/storage';
import { Question, getChapter, getAllQuestionEntries, getAllQuestions, getTopic, makeQid } from '../lib/data';
import { buildSets, calculateSessionCoins, CoinBreakdownItem, pickDailyIndices } from '../lib/mechanics';
import { getTodayISO, getYesterdayISO, hashString, seededIndices } from '../lib/utils';
import {
  ChapterStat,
  DEFAULT_EXAM_PROFILE,
  ExamHistoryEntry,
  ExamProfile,
  FocusDoneMap,
  MAX_EXAM_HISTORY,
  MAX_QUIZ_HISTORY,
  QuizHistoryEntry,
  applyAptitudeToChapterStats,
  applyQuizToChapterStats,
  isValidISODate,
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

interface AppState {
  darkMode: boolean;
  language: 'en' | 'hi';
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
  examProfile: ExamProfile;
  /** dateISO -> completed Today's Focus task ids. */
  focusDone: FocusDoneMap;

  toggleDarkMode: () => void;
  setLanguage: (lang: 'en' | 'hi') => void;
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
  /** Record one finished aptitude set against its chapter. */
  recordAptitudeResult: (subjectId: string, chapterId: string, correct: number, total: number) => void;
  setExamProfile: (patch: Partial<ExamProfile>) => void;
  /** Toggle a Today's Focus task checkbox for a local date. */
  toggleFocusTask: (dateISO: string, taskId: string) => void;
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
      language: 'en',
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
      examProfile: { ...DEFAULT_EXAM_PROFILE },
      focusDone: {},

      toggleDarkMode: () => set(s => ({ darkMode: !s.darkMode })),
      setLanguage: (lang) => set({ language: lang }),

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
        const entries = getAllQuestionEntries();
        const indices = pickDailyIndices(dateISO, entries.length, 20);
        if (indices.length === 0) return false;
        const questions = indices.map(i => entries[i].question);
        const qids = indices.map(i => entries[i].qid);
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
        let entries: { question: Question; qid: string }[];
        let label = 'Marathon Mode';
        if (topicId) {
          const topic = getTopic(topicId);
          if (!topic) return false;
          entries = [];
          for (const ch of topic.chapters) {
            for (let i = 0; i < ch.questions.length; i++) {
              entries.push({ question: ch.questions[i], qid: makeQid(topic.id, ch.id, i) });
            }
          }
          label = `Marathon · ${topic.name}`;
        } else {
          entries = getAllQuestionEntries();
        }
        if (entries.length === 0) return false;
        const seed = (Date.now() ^ hashString(label)) >>> 0;
        const picked = seededIndices(entries.length, 60, seed);
        const questions = picked.map(i => entries[i].question);
        const qids = picked.map(i => entries[i].qid);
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
          focusDone: {},
          // examProfile is a user preference (exam date, minutes, target) and is kept.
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
        language: s.language,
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
        examProfile: s.examProfile,
        focusDone: s.focusDone,
      }),
      merge: (persisted, current) => {
        const p: any = persisted && typeof persisted === 'object' ? persisted : {};
        const bookmarks: string[] = Array.isArray(p.bookmarks)
          ? p.bookmarks.filter((b: any) => typeof b === 'string' && b.split('|').length === 3)
          : [];
        const mistakes: Record<string, MistakeEntry> = {};
        if (p.mistakes && typeof p.mistakes === 'object') {
          for (const [k, v] of Object.entries(p.mistakes as Record<string, any>)) {
            if (k.split('|').length === 3 && v && typeof v.count === 'number') {
              mistakes[k] = { count: v.count, lastWrong: typeof v.lastWrong === 'number' ? v.lastWrong : 0 };
            }
          }
        }
        const completedSets: Record<string, true> = {};
        if (p.completedSets && typeof p.completedSets === 'object') {
          for (const [k, v] of Object.entries(p.completedSets as Record<string, any>)) {
            if (v) completedSets[k] = true;
          }
        }
        return {
          ...current,
          darkMode: typeof p.darkMode === 'boolean' ? p.darkMode : current.darkMode,
          language: p.language === 'hi' ? 'hi' : 'en',
          bookmarks,
          mistakes,
          completedSets,
          streak: typeof p.streak === 'number' && p.streak >= 0 ? p.streak : 0,
          lastStreakDate: typeof p.lastStreakDate === 'string' ? p.lastStreakDate : null,
          coins: typeof p.coins === 'number' ? p.coins : 0,
          dailyQuizDone: typeof p.dailyQuizDone === 'string' ? p.dailyQuizDone : null,
          chapterStats: sanitizeChapterStats(p.chapterStats),
          quizHistory: sanitizeQuizHistory(p.quizHistory),
          examHistory: sanitizeExamHistory(p.examHistory),
          examProfile: sanitizeExamProfile(p.examProfile),
          focusDone: sanitizeFocusDone(p.focusDone),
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
