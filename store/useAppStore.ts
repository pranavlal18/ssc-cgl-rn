import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkv } from '../lib/storage';
import { Question } from '../lib/data';
import { calculateSessionCoins, SessionResult } from '../lib/mechanics';

interface MistakeEntry {
  count: number;
  lastWrong: number;
}

interface CurrentQuiz {
  topicId: string;
  chapterId: string;
  setIndex: number;
  questions: Question[];
  answers: (number | null)[];
  startTime: number;
  streak: number;
  streak3: number;
  streak5: number;
  streak10: number;
}

interface AppState {
  darkMode: boolean;
  language: 'en' | 'hi';
  bookmarks: number[];
  mistakes: Record<string, MistakeEntry>;
  streak: number;
  lastStreakDate: string | null;
  coins: number;
  dailyQuizDone: string | null;
  currentQuiz: CurrentQuiz | null;

  toggleDarkMode: () => void;
  setLanguage: (lang: 'en' | 'hi') => void;
  toggleBookmark: (qid: number) => void;
  recordMistake: (qid: string) => void;
  addCoins: (amount: number) => void;
  startQuiz: (topicId: string, chapterId: string, setIndex: number) => void;
  answerQuestion: (index: number, answer: number) => void;
  finishQuiz: (opts?: { isDailyQuiz?: boolean; isMock?: boolean }) => { coins: number; accuracy: number; stats: SessionResult | null };
  completeDailyQuiz: () => void;
  resetStreakIfNeeded: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      darkMode: true,
      language: 'en',
      bookmarks: [],
      mistakes: {},
      streak: 0,
      lastStreakDate: null,
      coins: 0,
      dailyQuizDone: null,
      currentQuiz: null,

      toggleDarkMode: () => set(s => ({ darkMode: !s.darkMode })),
      setLanguage: (lang) => set({ language: lang }),

      toggleBookmark: (qid) => set(s => ({
        bookmarks: s.bookmarks.includes(qid)
          ? s.bookmarks.filter(x => x !== qid)
          : [...s.bookmarks, qid]
      })),

      recordMistake: (qid) => set(s => ({
        mistakes: {
          ...s.mistakes,
          [qid]: { count: (s.mistakes[qid]?.count ?? 0) + 1, lastWrong: Date.now() }
        }
      })),

      addCoins: (amount) => set(s => ({ coins: s.coins + amount })),

      startQuiz: (topicId, chapterId, setIndex) => {
        const { getQuestions, getChapter } = require('../lib/data');
        const { buildSets } = require('../lib/mechanics');

        const chapter = getChapter(topicId, chapterId);
        if (!chapter) return;

        const questions = chapter.questions;
        const sets = buildSets(questions);
        const setQuestions = sets[setIndex]?.map((i: number) => questions[i]) ?? [];

        set({
          currentQuiz: {
            topicId,
            chapterId,
            setIndex,
            questions: setQuestions,
            answers: Array(setQuestions.length).fill(null),
            startTime: Date.now(),
            streak: 0,
            streak3: 0,
            streak5: 0,
            streak10: 0,
          }
        });
      },

      answerQuestion: (index: number, answer: number) => set(s => {
        if (!s.currentQuiz) return s;
        const quiz = { ...s.currentQuiz };
        const wasCorrect = quiz.questions[index].answer === answer;
        quiz.answers[index] = answer;
        if (wasCorrect) {
          quiz.streak += 1;
          if (quiz.streak % 3 === 0) quiz.streak3++;
          if (quiz.streak % 5 === 0) quiz.streak5++;
          if (quiz.streak % 10 === 0) quiz.streak10++;
        } else {
          quiz.streak = 0;
        }
        const qid = `${quiz.topicId}-${quiz.chapterId}-${quiz.setIndex}-${index}`;
        get().recordMistake(qid);
        return { currentQuiz: quiz };
      }),

      finishQuiz: (opts = {}) => {
        const quiz = get().currentQuiz;
        if (!quiz) return { coins: 0, accuracy: 0, stats: null };

        const correct = quiz.answers.filter((a: number | null, i: number) => a === quiz.questions[i].answer).length;
        const wrong = quiz.answers.filter((a: number | null, i: number) => a !== null && a !== quiz.questions[i].answer).length;
        const skipped = quiz.answers.filter((a: number | null) => a === null).length;
        const accuracy = quiz.answers.length > 0 ? Math.round((correct / quiz.answers.length) * 100) : 0;
        const timeSpent = Math.floor((Date.now() - quiz.startTime) / 1000);

        const result: SessionResult = {
          correct,
          wrong,
          skipped,
          timeSpent,
          streak3: quiz.streak3,
          streak5: quiz.streak5,
          streak10: quiz.streak10,
          accuracy,
        };

        const coins = calculateSessionCoins(result, {
          isDailyQuiz: opts.isDailyQuiz,
          isMock: opts.isMock,
          setComplete: !opts.isDailyQuiz && !opts.isMock,
        });

        if (coins > 0) get().addCoins(coins);
        set({ currentQuiz: null });
        return { coins, accuracy, stats: result };
      },

      completeDailyQuiz: () => {
        const today = new Date().toISOString().slice(0, 10);
        set({ dailyQuizDone: today, streak: get().streak + 1, lastStreakDate: today });
        get().addCoins(200);
      },

      resetStreakIfNeeded: () => {
        const today = new Date().toISOString().slice(0, 10);
        const last = get().lastStreakDate;
        if (last && last !== today) {
          const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
          if (last !== yesterday) set({ streak: 0 });
        }
      },
    }),
    {
      name: 'app-store',
      storage: createJSONStorage(() => ({
        getItem: (k) => mmkv.getString(k) ?? null,
        setItem: (k, v) => mmkv.set(k, v),
        removeItem: (k) => mmkv.delete(k),
      })),
      partialize: (s) => ({
        darkMode: s.darkMode,
        language: s.language,
        bookmarks: s.bookmarks,
        mistakes: s.mistakes,
        streak: s.streak,
        lastStreakDate: s.lastStreakDate,
        coins: s.coins,
        dailyQuizDone: s.dailyQuizDone,
      }),
    }
  )
);