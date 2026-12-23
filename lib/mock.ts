import { Question, pickMockPoolQuestions } from './data';
import { EXAM_FACTS } from './examFacts';

export { computeExamScore, formatMarkValue } from './marks';
export type { ExamScore } from './marks';

export interface ExamSection {
  id: string;
  name: string;
  questions: Question[];
}

export interface MockPaper {
  id: string;
  title: string;
  subtitle: string;
  durationSec: number;
  /** When set, each section has its own countdown and closes when it ends. */
  sectionDurationSec?: number;
  sections: ExamSection[];
  totalQuestions: number;
  correctMark: number;
  wrongMark: number;
  examCategory: 'ssc' | 'railway';
}

type FallbackTuple = [string, [string, string, string, string], 0 | 1 | 2 | 3, string];

const FALLBACK_REASONING: FallbackTuple[] = [
  ['Find the next number: 2, 6, 12, 20, 30, ?', ['36', '40', '42', '44'], 2, 'Differences are 4, 6, 8, 10, so the next difference is 12 → 42.'],
  ['If RANK is coded as SBOL, how is TIME coded?', ['UJNF', 'SJNF', 'UJME', 'UIMF'], 0, 'Each letter moves one step forward: T→U, I→J, M→N, E→F.'],
  ['Find the odd one out: 3, 5, 7, 9', ['3', '5', '7', '9'], 3, '9 is the only composite number in the list.'],
  ["A is the brother of B's mother. How is A related to B?", ['Maternal uncle', 'Paternal uncle', 'Cousin', 'Grandfather'], 0, "The mother's brother is the maternal uncle."],
  ['A person walks 3 km north, then 4 km east. How far is he from the start?', ['5 km', '6 km', '7 km', '8 km'], 0, 'The path forms a 3-4-5 right triangle, so the distance is 5 km.'],
  ['What is the angle between the clock hands at 3:00?', ['60°', '75°', '90°', '120°'], 2, 'Each hour mark is 30°, and three marks separate the hands.'],
  ['Doctor : Hospital :: Teacher : ?', ['School', 'Book', 'Student', 'Exam'], 0, 'A doctor works in a hospital as a teacher works in a school.'],
  ['All pens are tools. All tools are useful. Which conclusion follows?', ['All pens are useful', 'All tools are pens', 'Some pens are not useful', 'No pen is useful'], 0, "The two universal statements combine to give 'all pens are useful'."],
  ['If CAT is written as 3-1-20, how is DOG written?', ['4-15-7', '4-14-7', '3-15-7', '4-15-8'], 0, 'D is 4, O is 15 and G is 7 in alphabet order.'],
  ['Complete the series: 1, 4, 9, 16, ?', ['20', '24', '25', '36'], 2, 'These are perfect squares, so the next term is 5² = 25.'],
];

const FALLBACK_QUANT: FallbackTuple[] = [
  ['What is 20% of 250?', ['40', '45', '50', '55'], 2, '20% of 250 = 0.20 × 250 = 50.'],
  ['Find the average of 2, 4, 6 and 8.', ['4', '5', '6', '7'], 1, 'The sum is 20 and there are four numbers, so the average is 5.'],
  ['A train covers 60 km in 1.5 hours. What is its average speed?', ['30 km/h', '40 km/h', '45 km/h', '50 km/h'], 1, 'Speed = distance ÷ time = 60 ÷ 1.5 = 40 km/h.'],
  ['Simple interest on ₹1,000 at 10% per year for 2 years is ___.', ['₹100', '₹200', '₹250', '₹300'], 1, 'SI = P × R × T ÷ 100 = 1000 × 10 × 2 ÷ 100 = ₹200.'],
  ['A shirt marked ₹800 is sold at a 25% discount. What is the selling price?', ['₹560', '₹600', '₹640', '₹680'], 1, '25% of 800 is 200, so the price is 800 − 200 = ₹600.'],
  ['What is 15% of 400?', ['45', '55', '60', '65'], 2, '0.15 × 400 = 60.'],
  ['The LCM of 12 and 18 is ___.', ['24', '36', '48', '72'], 1, '12 = 2² × 3 and 18 = 2 × 3², so the LCM is 2² × 3² = 36.'],
  ['A sum doubles in 5 years at simple interest. The annual rate is ___.', ['10%', '15%', '20%', '25%'], 2, 'The interest equals the principal in 5 years, so the rate is 100 ÷ 5 = 20%.'],
  ['The area of a circle with radius 7 cm is about ___.', ['44 cm²', '154 cm²', '196 cm²', '308 cm²'], 1, 'πr² = 22/7 × 49 = 154 cm².'],
  ['If 3x = 27, then x is ___.', ['3', '6', '9', '12'], 2, 'Dividing both sides by 3 gives x = 9.'],
];

function toQuestion(t: FallbackTuple): Question {
  return { q: t[0], options: [...t[1]] as [string, string, string, string], answer: t[2], explain: t[3] };
}

function rotate<T>(arr: T[], offset: number): T[] {
  if (arr.length === 0) return arr;
  const k = ((offset % arr.length) + arr.length) % arr.length;
  return [...arr.slice(k), ...arr.slice(0, k)];
}

export interface MockTestInfo {
  id: string;
  title: string;
  description: string;
  examCategory: 'ssc' | 'railway';
  stage?: 'cbt1' | 'cbt2' | 'sm_cbt';
}

const FULL_MOCK_COUNT = 2;

export const MOCK_TESTS: MockTestInfo[] = [
  { id: 'mock-1', title: 'SSC CGL Tier-I Quick Practice 1', description: 'Practice format · 4 sections · 40 questions · 60 min', examCategory: 'ssc' },
  { id: 'mock-2', title: 'SSC CGL Tier-I Quick Practice 2', description: 'Practice format · 4 sections · 40 questions · 60 min', examCategory: 'ssc' },
  { id: 'mock-3', title: 'SSC CGL Tier-I Quick Practice 3', description: 'Practice format · 4 sections · 40 questions · 60 min', examCategory: 'ssc' },
];

export const FULL_MOCK_TESTS: MockTestInfo[] = [
  {
    id: 'mock-full-1',
    title: 'SSC CGL 2026 Tier-I Full Mock 1',
    description: 'Full pattern · 4 sections · 100 questions · 200 marks · 60 min · 15-min subject timers',
    examCategory: 'ssc',
  },
  {
    id: 'mock-full-2',
    title: 'SSC CGL 2026 Tier-I Full Mock 2',
    description: 'Full pattern · 4 sections · 100 questions · 200 marks · 60 min · 15-min subject timers',
    examCategory: 'ssc',
  },
];

export const RRB_MOCK_TESTS: MockTestInfo[] = [
  {
    id: 'rrb-cbt1-1',
    title: 'NTPC Graduate CBT-1 Mock 1 · CEN 06/2025',
    description: 'CEN 06/2025 · 40 GA + 30 Math + 30 Reasoning · 100 Q · 90 min · +1 / −0.33',
    examCategory: 'railway',
    stage: 'cbt1',
  },
  {
    id: 'rrb-cbt1-2',
    title: 'NTPC Graduate CBT-1 Mock 2 · CEN 06/2025',
    description: 'CEN 06/2025 · 40 GA + 30 Math + 30 Reasoning · 100 Q · 90 min · +1 / −0.33',
    examCategory: 'railway',
    stage: 'cbt1',
  },
  {
    id: 'rrb-cbt2-sm-1',
    title: 'NTPC Graduate CBT-2 (SM/TA) Mock 1 · CEN 06/2025',
    description: 'CEN 06/2025 · SM/TA route · 50 GA + 35 Math + 35 Reasoning · 120 Q · 90 min · +1 / −0.33',
    examCategory: 'railway',
    stage: 'cbt2',
  },
  {
    id: 'rrb-cbt2-sm-2',
    title: 'NTPC Graduate CBT-2 (SM/TA) Mock 2 · CEN 06/2025',
    description: 'CEN 06/2025 · SM/TA route · 50 GA + 35 Math + 35 Reasoning · 120 Q · 90 min · +1 / −0.33',
    examCategory: 'railway',
    stage: 'cbt2',
  },
  {
    id: 'rrb-sm-cen-08-2026-1',
    title: 'Station Master CBT Mock 1 · CEN 08/2026',
    description: 'CEN 08/2026 (provisional pattern) · 60 Basic Science/Math/Analytical + 20 Logical + 20 Mental Reasoning · 100 Q · 120 min · +1 / −0.33',
    examCategory: 'railway',
    stage: 'sm_cbt',
  },
];

function variantOf(mockId: string): number {
  const idx = MOCK_TESTS.findIndex(m => m.id === mockId);
  return idx >= 0 ? idx : -1;
}

export function buildMockPaper(variant: number): MockPaper {
  const ga = pickMockPoolQuestions('ga', 10, variant * 10);
  const reasoning = rotate(FALLBACK_REASONING, variant * 3).map(toQuestion);
  const quant = rotate(FALLBACK_QUANT, variant * 4).map(toQuestion);
  const english = pickMockPoolQuestions('english', 10, variant * 10);

  const sections: ExamSection[] = [
    { id: 'ga', name: 'General Awareness', questions: ga },
    { id: 'reasoning', name: 'General Intelligence & Reasoning', questions: reasoning },
    { id: 'quant', name: 'Quantitative Aptitude', questions: quant },
    { id: 'english', name: 'English Comprehension', questions: english },
  ];
  const info = MOCK_TESTS[variant] ?? MOCK_TESTS[0];
  return {
    id: info.id,
    title: info.title,
    subtitle: 'Tier-I pattern · +2 for correct, −0.5 for wrong · no points',
    durationSec: EXAM_FACTS.sscCgl2026Tier1.durationSec,
    sections,
    totalQuestions: sections.reduce((sum, s) => sum + s.questions.length, 0),
    correctMark: EXAM_FACTS.sscCgl2026Tier1.correctMark,
    wrongMark: EXAM_FACTS.sscCgl2026Tier1.wrongMark,
    examCategory: 'ssc',
  };
}

export function buildFullMockPaper(variant: number): MockPaper {
  const v = ((variant % FULL_MOCK_COUNT) + FULL_MOCK_COUNT) % FULL_MOCK_COUNT;
  const reasoning = pickMockPoolQuestions('apt_reasoning', 25, v * 211 + 5);
  const ga = pickMockPoolQuestions('ga', 25, v * 317 + 7);
  const quant = pickMockPoolQuestions('apt_quant', 25, v * 419 + 11);
  const english = pickMockPoolQuestions('english', 25, v * 223 + 13);

  const sections: ExamSection[] = [
    { id: 'reasoning', name: 'General Intelligence & Reasoning', questions: reasoning },
    { id: 'ga', name: 'General Awareness', questions: ga },
    { id: 'quant', name: 'Quantitative Aptitude', questions: quant },
    { id: 'english', name: 'English Comprehension', questions: english },
  ];
  const info = FULL_MOCK_TESTS[v] ?? FULL_MOCK_TESTS[0];
  return {
    id: info.id,
    title: info.title,
    subtitle: 'Tier-I full pattern · 100 questions · 200 marks · 60 min · four 15-min subject timers · +2 correct, −0.5 wrong · no points',
    durationSec: EXAM_FACTS.sscCgl2026Tier1.durationSec,
    sectionDurationSec: EXAM_FACTS.sscCgl2026Tier1.sectionDurationSec,
    sections,
    totalQuestions: sections.reduce((sum, s) => sum + s.questions.length, 0),
    correctMark: EXAM_FACTS.sscCgl2026Tier1.correctMark,
    wrongMark: EXAM_FACTS.sscCgl2026Tier1.wrongMark,
    examCategory: 'ssc',
  };
}

/**
 * RRB NTPC Graduate CBT-1 (CEN 06/2025): 40 GA + 30 Math + 30 Reasoning = 100 Q.
 * NTPC Graduate CBT-2 for the SM/TA route (CEN 06/2025): 50 GA + 35 Math + 35 Reasoning = 120 Q.
 * Standalone Station Master CBT (CEN 08/2026): 60 Basic Science/Math/Analytical + 20 Logical
 * + 20 Mental Reasoning = 100 Q in 120 minutes.
 * All are +1 correct / -1/3 wrong with no English section.
 */
export function buildRrbMockPaper(mockId: string): MockPaper | null {
  const info = RRB_MOCK_TESTS.find(m => m.id === mockId);
  if (!info) return null;
  const variant = RRB_MOCK_TESTS.findIndex(m => m.id === mockId);

  if (info.stage === 'sm_cbt') {
    const facts = EXAM_FACTS.rrbStationMasterCen082026Cbt;
    const [basicCount, logicalCount, mentalCount] = facts.sectionQuestions;
    const gaShare = Math.ceil(basicCount / 2);
    const basicScience = [
      ...pickMockPoolQuestions('ga', gaShare, variant * 503 + 19),
      ...pickMockPoolQuestions('apt_quant', basicCount - gaShare, variant * 401 + 29),
    ];
    const logical = pickMockPoolQuestions('apt_reasoning', logicalCount, variant * 307 + 37);
    const mental = pickMockPoolQuestions('apt_reasoning', mentalCount, variant * 211 + 41);
    const sections: ExamSection[] = [
      {
        id: 'basic_science',
        name: 'Basic Science, Mathematical & Analytical Capability',
        questions: basicScience,
      },
      { id: 'logical', name: 'Logical Capability', questions: logical },
      { id: 'mental_reasoning', name: 'Mental Reasoning', questions: mental },
    ];
    const totalQ = sections.reduce((sum, s) => sum + s.questions.length, 0);
    return {
      id: info.id,
      title: info.title,
      subtitle: `Station Master CEN 08/2026 CBT · ${totalQ} questions · 120 min · +1 correct, −0.33 wrong · no points`,
      durationSec: facts.durationSec,
      sections,
      totalQuestions: totalQ,
      correctMark: facts.correctMark,
      wrongMark: facts.wrongMark,
      examCategory: 'railway',
    };
  }

  const isCbt2 = info.stage === 'cbt2';
  const facts = isCbt2
    ? EXAM_FACTS.rrbNtpcGraduateCen062025Cbt2
    : EXAM_FACTS.rrbNtpcGraduateCen062025Cbt1;
  const [gaCount, mathCount, reasCount] = facts.sectionQuestions;

  const ga = pickMockPoolQuestions('ga', gaCount, variant * 503 + 19);
  const quant = pickMockPoolQuestions('apt_quant', mathCount, variant * 401 + 29);
  const reasoning = pickMockPoolQuestions('apt_reasoning', reasCount, variant * 307 + 37);

  const sections: ExamSection[] = [
    { id: 'ga', name: 'General Awareness', questions: ga },
    { id: 'math', name: 'Mathematics', questions: quant },
    { id: 'reasoning', name: 'General Intelligence & Reasoning', questions: reasoning },
  ];

  const totalQ = sections.reduce((sum, s) => sum + s.questions.length, 0);
  return {
    id: info.id,
    title: info.title,
    subtitle: `${
      isCbt2 ? 'NTPC Graduate CBT-2 · SM/TA route · CEN 06/2025' : 'NTPC Graduate CBT-1 · CEN 06/2025'
    } · ${totalQ} questions · 90 min · +1 correct, −0.33 wrong · no points`,
    durationSec: facts.durationSec,
    sections,
    totalQuestions: totalQ,
    correctMark: facts.correctMark,
    wrongMark: facts.wrongMark,
    examCategory: 'railway',
  };
}

export function getMockPaper(mockId: string): MockPaper | null {
  if (mockId.startsWith('rrb-')) return buildRrbMockPaper(mockId);
  const fullVariant = FULL_MOCK_TESTS.findIndex(m => m.id === mockId);
  if (fullVariant >= 0) return buildFullMockPaper(fullVariant);
  const variant = variantOf(mockId);
  if (variant < 0) return null;
  return buildMockPaper(variant);
}


