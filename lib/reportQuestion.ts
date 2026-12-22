import { Linking } from 'react-native';
import type { Question } from './data';

/** Public issue tracker for question corrections; no backend or account required in-app. */
export const QUESTION_REPORT_URL = 'https://github.com/pranavlal18/ssc-cgl-rn/issues/new';

export interface QuestionReportContext {
  source?: string;
  qid?: string;
  index?: number;
  examId?: string;
}

export function buildQuestionReportUrl(
  question: Question,
  context: QuestionReportContext = {}
): string {
  const answerIndex = Math.max(0, Math.min(3, question.answer));
  const lines = [
    '### Question',
    question.q || '(empty)',
    '',
    '### Options',
    ...question.options.map((opt, i) => `${String.fromCharCode(65 + i)}. ${opt}`),
    '',
    '### Marked correct answer',
    `${String.fromCharCode(65 + answerIndex)}. ${question.options[answerIndex] ?? ''}`,
    '',
    '### What is wrong?',
    '(Describe the error here)',
    '',
    '### Context',
  ];
  if (context.source) lines.push(`Source: ${context.source}`);
  if (context.examId) lines.push(`Exam: ${context.examId}`);
  if (context.qid) lines.push(`Question ID: ${context.qid}`);
  if (context.index !== undefined) lines.push(`Question number: ${context.index + 1}`);
  if (question.passage) {
    lines.push('', '### Passage', question.passage);
  }

  const titleSource = (question.q || 'Question issue').replace(/\s+/g, ' ').trim();
  const title = `Question issue: ${titleSource.slice(0, 80)}${titleSource.length > 80 ? '...' : ''}`;
  return `${QUESTION_REPORT_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(lines.join('\n'))}`;
}

export async function openQuestionReport(
  question: Question,
  context?: QuestionReportContext
): Promise<void> {
  await Linking.openURL(buildQuestionReportUrl(question, context));
}
