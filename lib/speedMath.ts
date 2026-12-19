import { mmkv } from './storage';
import { fisherYates } from './shuffle';

export type SpeedMathModeId = 'squares' | 'cubes' | 'pct_frac' | 'tables' | 'mixed';

export interface SpeedMathModeMeta {
  id: SpeedMathModeId;
  title: string;
  subtitle: string;
  questionCount: number;
  timeLimitSec: number;
  color: string;
  icon: string;
}

export const SPEED_MATH_MODES: SpeedMathModeMeta[] = [
  {
    id: 'squares',
    title: 'Squares (11–35)',
    subtitle: 'Instant recall for arithmetic & DI speed',
    questionCount: 15,
    timeLimitSec: 60,
    color: '#2563eb',
    icon: 'grid',
  },
  {
    id: 'cubes',
    title: 'Cubes (2–20)',
    subtitle: 'Crucial for compound interest & series',
    questionCount: 12,
    timeLimitSec: 60,
    color: '#7c3aed',
    icon: 'cube',
  },
  {
    id: 'pct_frac',
    title: 'Percentage ↔ Fraction',
    subtitle: 'Convert high-frequency SSC & RRB values',
    questionCount: 15,
    timeLimitSec: 75,
    color: '#059669',
    icon: 'pie-chart',
  },
  {
    id: 'tables',
    title: 'Tables (12–25)',
    subtitle: 'Rapid mental multiplication drills',
    questionCount: 15,
    timeLimitSec: 60,
    color: '#d97706',
    icon: 'calculator',
  },
  {
    id: 'mixed',
    title: 'Mixed Speed Sprint',
    subtitle: 'Squares, cubes, fractions & tables combined',
    questionCount: 20,
    timeLimitSec: 90,
    color: '#dc2626',
    icon: 'flash',
  },
];

export interface SpeedMathQuestion {
  prompt: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  explain: string;
}

export interface SpeedMathBest {
  bestScore: number;
  total: number;
  bestTimeSec: number;
}

const BEST_KEY = 'speed_math_best_v1';

const PCT_FRAC_PAIRS: [string, string][] = [
  ['1/2', '50%'],
  ['1/3', '33.33%'],
  ['2/3', '66.67%'],
  ['1/4', '25%'],
  ['3/4', '75%'],
  ['1/5', '20%'],
  ['2/5', '40%'],
  ['3/5', '60%'],
  ['4/5', '80%'],
  ['1/6', '16.67%'],
  ['5/6', '83.33%'],
  ['1/7', '14.28%'],
  ['2/7', '28.57%'],
  ['3/7', '42.85%'],
  ['1/8', '12.5%'],
  ['3/8', '37.5%'],
  ['5/8', '62.5%'],
  ['7/8', '87.5%'],
  ['1/9', '11.11%'],
  ['2/9', '22.22%'],
  ['4/9', '44.44%'],
  ['1/11', '9.09%'],
  ['2/11', '18.18%'],
  ['3/11', '27.27%'],
  ['1/12', '8.33%'],
  ['5/12', '41.67%'],
  ['1/15', '6.67%'],
  ['1/16', '6.25%'],
  ['1/20', '5%'],
  ['1/25', '4%'],
];

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function numericOptions(correct: number, deltas: number[]): { options: [string, string, string, string]; answer: 0 | 1 | 2 | 3 } {
  const seen = new Set<number>([correct]);
  const pool = fisherYates(deltas);
  for (const d of pool) {
    if (seen.size >= 4) break;
    const v = correct + d;
    if (v > 0 && v !== correct) seen.add(v);
  }
  let bump = 1;
  while (seen.size < 4) {
    if (!seen.has(correct + bump)) seen.add(correct + bump);
    bump++;
  }
  const shuffled = fisherYates(Array.from(seen));
  return {
    options: shuffled.map(String) as [string, string, string, string],
    answer: shuffled.indexOf(correct) as 0 | 1 | 2 | 3,
  };
}

function genSquare(): SpeedMathQuestion {
  const n = randInt(11, 35);
  const ans = n * n;
  const { options, answer } = numericOptions(ans, [-10, 10, -20, 20, -1, 1, -2 * n + 1, 2 * n + 1, 12, -12]);
  return {
    prompt: `${n}² = ?`,
    options,
    answer,
    explain: `${n} × ${n} = ${ans}`,
  };
}

function genCube(): SpeedMathQuestion {
  const n = randInt(2, 20);
  const ans = n * n * n;
  const spread = Math.max(10, Math.round(ans * 0.08));
  const { options, answer } = numericOptions(ans, [-spread, spread, -10, 10, -100, 100, -2, 2, -20, 20]);
  return {
    prompt: `${n}³ = ?`,
    options,
    answer,
    explain: `${n} × ${n} × ${n} = ${ans}`,
  };
}

function genTable(): SpeedMathQuestion {
  const a = randInt(12, 25);
  const b = randInt(3, 19);
  const ans = a * b;
  const { options, answer } = numericOptions(ans, [-a, a, -b, b, -10, 10, -2, 2, -4, 4]);
  return {
    prompt: `${a} × ${b} = ?`,
    options,
    answer,
    explain: `${a} × ${b} = ${ans}`,
  };
}

function genPctFrac(): SpeedMathQuestion {
  const idx = randInt(0, PCT_FRAC_PAIRS.length - 1);
  const [frac, pct] = PCT_FRAC_PAIRS[idx];
  const askPct = Math.random() < 0.5;
  const correct = askPct ? pct : frac;
  const distractors = fisherYates(
    PCT_FRAC_PAIRS.filter((_, i) => i !== idx).map(p => (askPct ? p[1] : p[0]))
  ).slice(0, 3);
  const shuffled = fisherYates([correct, ...distractors]);
  return {
    prompt: askPct ? `${frac} equals which percentage?` : `${pct} equals which fraction?`,
    options: shuffled as [string, string, string, string],
    answer: shuffled.indexOf(correct) as 0 | 1 | 2 | 3,
    explain: `${frac} = ${pct}`,
  };
}

export function generateSpeedMathDrill(modeId: SpeedMathModeId): SpeedMathQuestion[] {
  const meta = SPEED_MATH_MODES.find(m => m.id === modeId) ?? SPEED_MATH_MODES[0];
  const out: SpeedMathQuestion[] = [];
  const seenPrompts = new Set<string>();
  let guard = 0;
  while (out.length < meta.questionCount && guard < meta.questionCount * 10) {
    guard++;
    let q: SpeedMathQuestion;
    if (modeId === 'squares') q = genSquare();
    else if (modeId === 'cubes') q = genCube();
    else if (modeId === 'pct_frac') q = genPctFrac();
    else if (modeId === 'tables') q = genTable();
    else {
      const r = out.length % 4;
      q = r === 0 ? genSquare() : r === 1 ? genCube() : r === 2 ? genPctFrac() : genTable();
    }
    if (!seenPrompts.has(q.prompt)) {
      seenPrompts.add(q.prompt);
      out.push(q);
    }
  }
  return out;
}

export function readSpeedMathBests(): Partial<Record<SpeedMathModeId, SpeedMathBest>> {
  const raw = mmkv.getString(BEST_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordSpeedMathBest(modeId: SpeedMathModeId, score: number, total: number, timeSec: number): boolean {
  const bests = readSpeedMathBests();
  const prev = bests[modeId];
  const isBetter =
    !prev || score > prev.bestScore || (score === prev.bestScore && timeSec < prev.bestTimeSec);
  if (isBetter) {
    bests[modeId] = { bestScore: score, total, bestTimeSec: timeSec };
    mmkv.set(BEST_KEY, JSON.stringify(bests));
  }
  return isBetter;
}
