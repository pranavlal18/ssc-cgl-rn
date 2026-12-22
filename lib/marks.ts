import type { Question } from './data';

export const SSC_CORRECT_MARK = 2;
export const SSC_WRONG_MARK = -0.5;
export const RRB_CORRECT_MARK = 1;
/** Exact RRB NTPC penalty is one third of a mark (displayed as -0.33). */
export const RRB_WRONG_MARK = -1 / 3;

/** Format a mark for UI display without exposing floating-point noise. */
export function formatMarkValue(mark: number): string {
  if (!Number.isFinite(mark)) return '0';
  if (Math.abs(mark + 1 / 3) < 1e-6) return '-0.33';
  const rounded = Math.round(mark * 100) / 100;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

export interface ExamScore {
  correct: number;
  wrong: number;
  unattempted: number;
  total: number;
  score: number;
  maxScore: number;
  accuracy: number;
}

export function computeExamScore(
  questions: Question[],
  answers: (number | null)[],
  correctMark = SSC_CORRECT_MARK,
  wrongMark = SSC_WRONG_MARK
): ExamScore {
  let correct = 0;
  let wrong = 0;
  let unattempted = 0;
  for (let i = 0; i < questions.length; i++) {
    const a = answers[i];
    if (a === null || a === undefined) unattempted++;
    else if (a === questions[i].answer) correct++;
    else wrong++;
  }
  const total = questions.length;
  const score = correct * correctMark + wrong * wrongMark;
  const accuracy = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
  return {
    correct,
    wrong,
    unattempted,
    total,
    score: Math.round(score * 100) / 100,
    maxScore: Math.round(total * correctMark * 100) / 100,
    accuracy,
  };
}
