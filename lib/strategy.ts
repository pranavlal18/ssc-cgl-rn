import rawStrategy from '../assets/data/strategy.json';
import { hashString } from './utils';
import { ExamProfile, WeakChapter, WeakSection } from './stats';
import { DAILY_MINUTES_MAX, DAILY_MINUTES_MIN } from './limits';

// ---------------------------------------------------------------------------
// Types (mirror assets/data/strategy.json)
// ---------------------------------------------------------------------------

export interface PatternSection {
  id: string;
  session?: string;
  name: string;
  questions: number;
  marks: number;
  minutes: number;
  /** Official per-section timer in minutes, when the notice fixes one. */
  timerMin?: number;
  /** Mandatory but qualifying section (CKT, DEST). */
  qualifying?: boolean;
  /** Question distribution or timing is indicative, not guaranteed by the notice. */
  indicative?: boolean;
  focus: string;
  strategy: string;
}

export interface PatternPaper {
  id: string;
  name: string;
  questions: number;
  marks: number;
  minutes: number;
  /** Eligible posts for optional papers; absent means all candidates. */
  restrictedTo?: string;
  note: string;
}

export interface PatternStat {
  label: string;
  value: string;
}

export interface ExamPattern {
  id: string;
  name: string;
  title: string;
  tagline: string;
  cycle: string;
  /** Versioned identifier tied to the notice/CEN (e.g. `ssc_cgl_2026_tier1`). */
  patternKey: string;
  /** Notice/CEN identifier this pattern was verified against. */
  notificationId: string;
  /** Notice date when known (`YYYY-MM-DD`). */
  noticeDate?: string | null;
  noticeUrl?: string;
  /** Clause/page reference inside the notice. */
  sourceRef?: string;
  /** Date the pattern snapshot was audited (`YYYY-MM-DD`). */
  auditDate?: string;
  /** Pattern awaits direct verification against the official notice. */
  provisional?: boolean;
  /** Optional overview stats for patterns without conventional marks. */
  stats?: PatternStat[];
  /** Marks per correct answer for the score simulator. */
  correctMark?: number;
  /** Marks per wrong answer for the score simulator. */
  wrongMark?: number;
  totalQuestions: number;
  totalMarks: number;
  durationMin: number;
  qualifying: boolean;
  markScheme: string;
  sections: PatternSection[];
  papers?: PatternPaper[];
  notes: string[];
}

export type TrickSubject = 'quant' | 'reasoning' | 'english' | 'gk' | 'strategy';

export interface Trick {
  id: string;
  subject: TrickSubject;
  topic: string;
  title: string;
  trick: string;
  example?: string;
}

export interface StrategyMeta {
  updated: string;
  title: string;
  disclaimer: string;
}

export interface StrategyData {
  meta: StrategyMeta;
  patterns: ExamPattern[];
  tricks: Trick[];
}

const DATA = rawStrategy as unknown as StrategyData;

export const STRATEGY: StrategyData = DATA;
export const PATTERNS: ExamPattern[] = DATA.patterns ?? [];
export const TRICKS: Trick[] = DATA.tricks ?? [];
export const STRATEGY_META: StrategyMeta = DATA.meta ?? {
  updated: '',
  title: 'SSC CGL exam pattern & shortcut guide',
  disclaimer: 'Verify with the latest official SSC notification at ssc.gov.in.',
};

export const TRICK_SUBJECTS: { id: TrickSubject; label: string; color: string }[] = [
  { id: 'quant', label: 'Quant', color: '#d97706' },
  { id: 'reasoning', label: 'Reasoning', color: '#7c3aed' },
  { id: 'english', label: 'English', color: '#0284c7' },
  { id: 'gk', label: 'GK', color: '#059669' },
  { id: 'strategy', label: 'Strategy', color: '#dc2626' },
];

export function getPattern(id: string): ExamPattern | undefined {
  return PATTERNS.find(p => p.id === id);
}

export function getTricksBySubject(subject: TrickSubject | 'all'): Trick[] {
  if (subject === 'all') return TRICKS;
  return TRICKS.filter(t => t.subject === subject);
}

export function trickSubjectColor(subject: string): string {
  return TRICK_SUBJECTS.find(s => s.id === subject)?.color ?? '#2563eb';
}

export function trickSubjectLabel(subject: string): string {
  return TRICK_SUBJECTS.find(s => s.id === subject)?.label ?? 'General';
}

/** Deterministic daily pick from the bundled tricks (changes every local date). */
export function getTrickOfDay(dateISO: string, tricks: Trick[] = TRICKS): Trick | null {
  if (tricks.length === 0) return null;
  const idx = hashString(dateISO || 'today') % tricks.length;
  return tricks[idx] ?? tricks[0];
}

export function formatMinutesLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} hr` : `${h} hr ${rest} min`;
}

// ---------------------------------------------------------------------------
// Today's Focus generator
// ---------------------------------------------------------------------------

export interface FocusInput {
  dateISO: string;
  profile: ExamProfile;
  weakChapters: WeakChapter[];
  weakSections: WeakSection[];
  mistakesCount: number;
  dailyQuizDoneToday: boolean;
}

export interface FocusTask {
  id: string;
  /** Ionicons glyph name (cast in the screen). */
  icon: string;
  title: string;
  subtitle: string;
  minutes: number;
  route: string;
  actionLabel: string;
}

export interface TodayFocus {
  daysLeft: number | null;
  examDatePassed: boolean;
  tasks: FocusTask[];
  totalMinutes: number;
}

function isoToUtcMs(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return ms;
}

/** Whole days from todayISO to examDateISO (negative when the exam date has passed). */
export function daysUntil(examDateISO: string | null, todayISO: string): number | null {
  if (!examDateISO) return null;
  const exam = isoToUtcMs(examDateISO);
  const today = isoToUtcMs(todayISO);
  if (exam === null || today === null) return null;
  return Math.round((exam - today) / 86400000);
}

/**
 * Three deterministic daily tasks from the learner's current data:
 * 1) drill the weakest chapter (or a baseline quiz), 2) review mistakes / revise,
 * 3) timed exam-style practice. Never throws and always returns 3 tasks.
 */
export function getTodayFocus(input: FocusInput): TodayFocus {
  const total = Math.round(
    Math.min(DAILY_MINUTES_MAX, Math.max(DAILY_MINUTES_MIN, Number.isFinite(input.profile.dailyMinutes) ? input.profile.dailyMinutes : 45))
  );
  const minutes1 = Math.max(5, Math.round(total * 0.4));
  const minutes2 = Math.max(5, Math.round(total * 0.25));
  const minutes3 = Math.max(5, total - minutes1 - minutes2);
  const totalMinutes = minutes1 + minutes2 + minutes3;

  const daysLeft = daysUntil(input.profile.examDate, input.dateISO);
  const activeExam = input.profile.activeExam ?? 'ssc_cgl';
  const isRailwayFocus = activeExam === 'rrb_ntpc_sm';

  const filteredChapters = isRailwayFocus
    ? input.weakChapters.filter(c => c.topicId !== 'english')
    : input.weakChapters;
  const chapter = filteredChapters[0];
  const filteredSections = isRailwayFocus
    ? input.weakSections.filter(s => s.id !== 'english')
    : input.weakSections;
  const section = filteredSections[0];
  const mistakes = Math.max(0, Math.floor(input.mistakesCount || 0));

  // Task 1 — weakest chapter drill, or a baseline quiz.
  let task1: FocusTask;
  if (chapter) {
    const stat =
      chapter.accuracy !== null
        ? `${chapter.accuracy}% accuracy`
        : `${chapter.mistakeCount} mistake${chapter.mistakeCount === 1 ? '' : 's'} saved`;
    task1 = {
      id: `drill:${chapter.key}`,
      icon: 'trending-up',
      title: `Strengthen ${chapter.chapterName}`,
      subtitle: `Weakest area · ${stat}`,
      minutes: minutes1,
      route: chapter.route,
      actionLabel: 'Practice',
    };
  } else if (!input.dailyQuizDoneToday) {
    task1 = {
      id: 'drill:daily-quiz',
      icon: 'calendar',
      title: 'Take the Daily Quiz',
      subtitle: isRailwayFocus
        ? '20 Math/Reasoning/GA questions · builds streak'
        : '20 mixed questions · builds your baseline & streak',
      minutes: minutes1,
      route: '/quiz/daily',
      actionLabel: 'Start',
    };
  } else if (isRailwayFocus) {
    task1 = {
      id: 'drill:rrb-cbt1',
      icon: 'train',
      title: 'Take RRB NTPC CBT-1 Mock 1',
      subtitle: '40 GA + 30 Math + 30 Reasoning · 90 min · +1 / −0.33',
      minutes: minutes1,
      route: '/mock/rrb-cbt1-1',
      actionLabel: 'Start Mock',
    };
  } else {
    task1 = {
      id: 'drill:quick-mock',
      icon: 'trophy',
      title: 'Try a 40-question Quick Mock',
      subtitle: '4 sections · 60 minutes · reveals your weak sections',
      minutes: minutes1,
      route: '/mock/mock-1',
      actionLabel: 'Start Mock',
    };
  }

  // Task 2 — mistake review, or a quick revision.
  const task2: FocusTask =
    mistakes > 0
      ? {
          id: 'mistakes:review',
          icon: 'alert-circle',
          title: `Review ${mistakes} saved mistake${mistakes === 1 ? '' : 's'}`,
          subtitle: 'Retest corrected questions and remove them',
          minutes: minutes2,
          route: '/study/mistakes',
          actionLabel: 'Review',
        }
      : {
          id: 'revision:oneliners',
          icon: 'document-text',
          title: 'Revise one-liners',
          subtitle: isRailwayFocus
            ? 'Quick General Science & Railway static facts'
            : 'Quick facts for GA and static GK',
          minutes: minutes2,
          route: '/study/oneliners',
          actionLabel: 'Revise',
        };

  // Task 3 — timed exam / Station Master CBAT practice.
  let task3: FocusTask;
  if (activeExam !== 'ssc_cgl' && hashString(input.dateISO) % 2 === 0) {
    task3 = {
      id: 'timed:sm-cbat',
      icon: 'flash',
      title: 'Station Master CBAT Psycho Drill',
      subtitle: '5 timed practice batteries · official T-score ≥ 42 (30% merit)',
      minutes: minutes3,
      route: '/study/cbat',
      actionLabel: 'Train CBAT',
    };
  } else if (section) {
    task3 = {
      id: `timed:${section.key}`,
      icon: 'timer',
      title: isRailwayFocus ? 'Take Station Master CBT-2 Mock' : 'Take a Timed Mock Test',
      subtitle: `Lowest section: ${section.name} (avg ${section.avgScorePct}%)`,
      minutes: minutes3,
      route: isRailwayFocus ? '/mock/rrb-cbt2-sm-1' : '/mock/mock-full-1',
      actionLabel: 'Full Mock',
    };
  } else if (isRailwayFocus) {
    task3 = {
      id: 'timed:rrb-cbt2',
      icon: 'timer',
      title: 'Challenge: Station Master CBT-2 Mock',
      subtitle: '120 Q · 50 GA + 35 Math + 35 Reasoning · 90 min',
      minutes: minutes3,
      route: '/mock/rrb-cbt2-sm-1',
      actionLabel: 'Start Mock',
    };
  } else if (task1.id === 'drill:quick-mock') {
    task3 = {
      id: 'timed:full-mock',
      icon: 'timer',
      title: 'Challenge yourself: Full Tier-I Mock',
      subtitle: '100 questions · 4 sections · 200 marks · 60 minutes',
      minutes: minutes3,
      route: '/mock/mock-full-1',
      actionLabel: 'Full Mock',
    };
  } else {
    task3 = {
      id: 'timed:quick-mock',
      icon: 'timer',
      title: 'Try a 40-question Quick Mock',
      subtitle: '4 sections · 60 minutes · see your section strengths',
      minutes: minutes3,
      route: '/mock/mock-1',
      actionLabel: 'Start Mock',
    };
  }

  return {
    daysLeft,
    examDatePassed: daysLeft !== null && daysLeft < 0,
    tasks: [task1, task2, task3],
    totalMinutes,
  };
}
