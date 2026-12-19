import type { Question } from './data';
import type { ExamSection } from './mock';

/**
 * Regex detecting options whose wording depends on position/labels (A, B, C, D)
 * or references other choices ("All of the above", "Both A and B", etc.).
 * When any option matches, option order is preserved so meaning stays intact.
 */
const POSITIONAL_OPTION_RE =
  /\b(all of (?:the )?above|none of (?:the )?above|all of these|none of these|above (?:two|three|statements?|options?)|below|both\s+(?:\(?[a-d1-4i]+\)?)\s+(?:and|&)\s+(?:\(?[a-d1-4i]+\)?)|either\s+(?:\(?[a-d1-4i]+\)?)\s+or\s+(?:\(?[a-d1-4i]+\)?)|neither\s+(?:\(?[a-d1-4i]+\)?)\s+nor\s+(?:\(?[a-d1-4i]+\)?)|only\s+\(?[a-d1-4i]+\)?\b|both\s+are\s+(?:correct|true|false)|all\s+are\s+(?:correct|true|false)|none\s+is\s+(?:correct|true|false))\b/i;

const LEADING_REF_RE = /^\s*\(?[a-d1-4i]+\)?\s+(?:and|&)\s+\(?[a-d1-4i]+\)?\s*$/i;

export function shouldShuffleOptions(options: readonly string[]): boolean {
  let nonEmpty = 0;
  for (const raw of options) {
    const opt = (raw ?? '').trim();
    if (!opt) return false; // Keep intact if any option slot is blank
    nonEmpty++;
    if (POSITIONAL_OPTION_RE.test(opt) || LEADING_REF_RE.test(opt)) {
      return false;
    }
  }
  return nonEmpty === 4;
}

/**
 * Pure Fisher-Yates shuffle returning a new array (never mutates input).
 */
export function fisherYates<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Returns a copy of `question` with options shuffled and `answer` remapped,
 * unless option text contains positional references.
 */
export function shuffleQuestionOptions(question: Question, rng: () => number = Math.random): Question {
  if (!shouldShuffleOptions(question.options)) {
    return question;
  }
  const perm = fisherYates([0, 1, 2, 3], rng);
  const newOptions = [
    question.options[perm[0]],
    question.options[perm[1]],
    question.options[perm[2]],
    question.options[perm[3]],
  ] as [string, string, string, string];
  const newAnswerIdx = perm.indexOf(question.answer);
  const answer = (newAnswerIdx === 1 || newAnswerIdx === 2 || newAnswerIdx === 3 ? newAnswerIdx : 0) as
    | 0
    | 1
    | 2
    | 3;
  return {
    ...question,
    options: newOptions,
    answer,
  };
}

export interface ShuffleOptions {
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  rng?: () => number;
}

/**
 * Shuffles paired `(questions, qids)` while keeping:
 *  - each `qid` strictly matched to its question (so mistakes/bookmarks/stats remain exact),
 *  - comprehension passage groups contiguous when shuffling question order.
 */
export function shuffleQuizPayload(
  questions: Question[],
  qids: (string | null)[],
  opts: ShuffleOptions = {}
): { questions: Question[]; qids: (string | null)[] } {
  const { shuffleQuestions = true, shuffleOptions = true, rng = Math.random } = opts;
  if (questions.length === 0) return { questions: [], qids: [] };

  const indices = questions.map((_, i) => i);
  let orderedIndices = indices;

  if (shuffleQuestions && questions.length > 1) {
    // Group contiguous passage blocks together so reading passages stay intact.
    const groups: number[][] = [];
    const seenGroup = new Map<string, number[]>();
    for (const i of indices) {
      const pg = questions[i].passageGroup;
      if (pg) {
        let bucket = seenGroup.get(pg);
        if (!bucket) {
          bucket = [];
          seenGroup.set(pg, bucket);
          groups.push(bucket);
        }
        bucket.push(i);
      } else {
        groups.push([i]);
      }
    }
    orderedIndices = fisherYates(groups, rng).flat();
  }

  const outQuestions = orderedIndices.map(i => {
    const q = questions[i];
    return shuffleOptions ? shuffleQuestionOptions(q, rng) : q;
  });
  const outQids = orderedIndices.map(i => qids[i] ?? null);
  return { questions: outQuestions, qids: outQids };
}

/**
 * Shuffles questions and options inside each ExamSection independently
 * so section order matches the official exam blueprint while defeating muscle memory.
 */
export function shuffleExamSections(
  sections: ExamSection[],
  opts: ShuffleOptions = {}
): ExamSection[] {
  return sections.map(sec => {
    const { questions } = shuffleQuizPayload(
      sec.questions,
      Array(sec.questions.length).fill(null),
      opts
    );
    return { ...sec, questions };
  });
}
