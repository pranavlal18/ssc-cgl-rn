import { CbatHistoryEntry, ExamHistoryEntry } from './stats';

export type CbatBatteryId =
  | 'intelligence'
  | 'selective_attention'
  | 'spatial_scanning'
  | 'info_ordering'
  | 'personality';

export interface CbatBatteryMeta {
  id: CbatBatteryId;
  title: string;
  shortTitle: string;
  subtitle: string;
  questionCount: number;
  timeLimitSec: number;
  targetMsPerQ: number;
  color: string;
  icon: string;
}

export const CBAT_BATTERIES: CbatBatteryMeta[] = [
  {
    id: 'intelligence',
    title: '1. Intelligence Test',
    shortTitle: 'Intelligence',
    subtitle: 'Spot the odd pattern or symbolic code out of 5 choices under time pressure.',
    questionCount: 12,
    timeLimitSec: 120,
    targetMsPerQ: 7500,
    color: '#7c3aed',
    icon: 'shapes',
  },
  {
    id: 'selective_attention',
    title: '2. Selective Attention (Odd Digits)',
    shortTitle: 'Odd Digits',
    subtitle: 'Scan each digit string rapidly and sum ONLY the odd digits cleanly.',
    questionCount: 15,
    timeLimitSec: 90,
    targetMsPerQ: 5000,
    color: '#0284c7',
    icon: 'calculator',
  },
  {
    id: 'spatial_scanning',
    title: '3. Spatial Scanning (Shortest Route)',
    shortTitle: 'Shortest Route',
    subtitle: 'Find the shortest unobstructed path from S to T on the station track grid.',
    questionCount: 10,
    timeLimitSec: 120,
    targetMsPerQ: 9500,
    color: '#059669',
    icon: 'git-branch',
  },
  {
    id: 'info_ordering',
    title: '4. Information Ordering (Table)',
    shortTitle: 'Info Ordering',
    subtitle: 'Apply step-by-step yard transformation rules left-to-right to track token order.',
    questionCount: 10,
    timeLimitSec: 120,
    targetMsPerQ: 9500,
    color: '#d97706',
    icon: 'swap-horizontal',
  },
  {
    id: 'personality',
    title: '5. Operational Judgment',
    shortTitle: 'Personality',
    subtitle: 'Station Master safety, rule-compliance, and calm crisis-response choices.',
    questionCount: 12,
    timeLimitSec: 120,
    targetMsPerQ: 8000,
    color: '#dc2626',
    icon: 'shield-checkmark',
  },
];

export interface CbatGridVisual {
  type: 'grid';
  size: number;
  cells: string[][]; // 'S', 'T', 'X', '.', or 'A'/'B'/'C'/'D'
}

export interface CbatRuleVisual {
  type: 'rules';
  initial: string[];
  steps: string[];
}

export interface CbatPromptQuestion {
  prompt: string;
  visual?: CbatGridVisual | CbatRuleVisual;
  options: string[];
  answer: number;
  explain: string;
}

function makeRng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pickInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function uniqueNumericOptions(correct: number, rng: () => number, minVal = 1, maxOffset = 6): { options: string[]; answer: number } {
  const set = new Set<number>([correct]);
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard++;
    const delta = pickInt(rng, -maxOffset, maxOffset);
    const val = correct + delta;
    if (val >= minVal && val !== correct) set.add(val);
  }
  let fallback = minVal;
  while (set.size < 4) {
    if (!set.has(fallback)) set.add(fallback);
    fallback++;
  }
  const nums = shuffleWithRng(Array.from(set), rng);
  return {
    options: nums.map(String),
    answer: nums.indexOf(correct),
  };
}

function buildIntelligenceDrill(count: number, seed: number): CbatPromptQuestion[] {
  const rng = makeRng(seed);
  const symbolSets = [
    ['▲', '●', '■', '◆', '★'],
    ['△', '○', '□', '◇', '☆'],
    ['↑', '→', '↓', '←', '↗'],
    ['A', 'E', 'I', 'O', 'U'],
  ];
  const out: CbatPromptQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const mode = i % 4;
    if (mode === 0) {
      // Mirror/palindrome vs non-palindrome code
      const syms = symbolSets[i % symbolSets.length];
      const opts: string[] = [];
      for (let k = 0; k < 4; k++) {
        const a = syms[(k + i) % syms.length];
        const b = syms[(k + i + 1) % syms.length];
        opts.push(`${a}${b}${b}${a}`);
      }
      const odd = `${syms[0]}${syms[1]}${syms[2]}${syms[0]}`;
      const all = shuffleWithRng([...opts, odd], rng);
      out.push({
        prompt: 'Find the odd pattern out among the 5 blocks:',
        options: all,
        answer: all.indexOf(odd),
        explain: `${odd} is not symmetrical (ABBA mirror pattern), while the other four are palindromes.`,
      });
    } else if (mode === 1) {
      // Constant sum of 3 positive numbers vs guaranteed-different outlier
      const targetSum = pickInt(rng, 14, 21);
      const opts: string[] = [];
      const seen = new Set<string>();
      let guard = 0;
      while (opts.length < 4 && guard < 100) {
        guard++;
        const a = pickInt(rng, 2, 7);
        const maxB = Math.min(8, targetSum - a - 1);
        if (maxB < 1) continue;
        const b = pickInt(rng, 1, maxB);
        const c = targetSum - a - b;
        if (c < 1) continue;
        const label = `${a} · ${b} · ${c}`;
        if (!seen.has(label)) {
          seen.add(label);
          opts.push(label);
        }
      }
      const badDelta = pickInt(rng, 2, 4);
      const badA = pickInt(rng, 2, 6);
      const badB = pickInt(rng, 3, 7);
      const badC = Math.max(1, targetSum + badDelta - badA - badB);
      const bad = `${badA} · ${badB} · ${badC}`;
      const all = shuffleWithRng([...opts, bad], rng);
      out.push({
        prompt: 'Find the odd triplet out (check digit totals):',
        options: all,
        answer: all.indexOf(bad),
        explain: `Four triplets sum to ${targetSum}, whereas ${bad} sums to ${badA + badB + badC}.`,
      });
    } else if (mode === 2) {
      // Repeated symbol position
      const s = symbolSets[0];
      const base = shuffleWithRng([...s.slice(0, 4)], rng);
      const opts = [0, 1, 2, 3].map(k => {
        const ch = base[k];
        return `${ch}${ch} ${base[(k + 1) % 4]}`;
      });
      const odd = `${base[0]} ${base[1]}${base[1]}`;
      const all = shuffleWithRng([...opts, odd], rng);
      out.push({
        prompt: 'Spot the block whose twin-symbol structure breaks the rule:',
        options: all,
        answer: all.indexOf(odd),
        explain: `${odd} doubles the last symbol instead of the first symbol.`,
      });
    } else {
      // Letter gap rule
      const startBase = pickInt(rng, 65, 76);
      const step = pickInt(rng, 2, 3);
      const opts: string[] = [];
      for (let k = 0; k < 4; k++) {
        const c0 = startBase + k * 2;
        opts.push(
          `${String.fromCharCode(c0)}${String.fromCharCode(c0 + step)}${String.fromCharCode(c0 + step * 2)}`
        );
      }
      const oddStart = startBase + 5;
      const odd = `${String.fromCharCode(oddStart)}${String.fromCharCode(oddStart + step)}${String.fromCharCode(oddStart + step * 2 + 2)}`;
      const all = shuffleWithRng([...opts, odd], rng);
      out.push({
        prompt: 'Find the odd letter cluster out (alphabet step):',
        options: all,
        answer: all.indexOf(odd),
        explain: `Four clusters increase by +${step} twice, while ${odd} skips extra letters.`,
      });
    }
  }
  return out;
}

function buildSelectiveAttentionDrill(count: number, seed: number): CbatPromptQuestion[] {
  const rng = makeRng(seed);
  const out: CbatPromptQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const len = i < 5 ? 7 : 9;
    const digits: number[] = [];
    for (let k = 0; k < len; k++) digits.push(pickInt(rng, 1, 9));
    // Ensure at least two odd digits exist
    if (digits.every(d => d % 2 === 0)) digits[pickInt(rng, 0, len - 1)] = 5;
    const oddList = digits.filter(d => d % 2 === 1);
    const sum = oddList.reduce((acc, n) => acc + n, 0);
    const { options, answer } = uniqueNumericOptions(sum, rng, 1, 5);
    out.push({
      prompt: `Add ONLY the ODD digits in:  ${digits.join('  ')}`,
      options,
      answer,
      explain: `Odd digits: ${oddList.join(' + ')} = ${sum}. (Ignore even digits.)`,
    });
  }
  return out;
}

function shortestDistance(cells: string[][]): number | null {
  const n = cells.length;
  let sr = -1;
  let sc = -1;
  let tr = -1;
  let tc = -1;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (cells[r][c] === 'S') {
        sr = r;
        sc = c;
      } else if (cells[r][c] === 'T') {
        tr = r;
        tc = c;
      }
    }
  }
  if (sr < 0 || tr < 0) return null;
  const dist = Array.from({ length: n }, () => Array(n).fill(-1));
  const queue: [number, number][] = [[sr, sc]];
  dist[sr][sc] = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    if (r === tr && c === tc) return dist[r][c];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && cells[nr][nc] !== 'X' && dist[nr][nc] === -1) {
        dist[nr][nc] = dist[r][c] + 1;
        queue.push([nr, nc]);
      }
    }
  }
  return null;
}

function buildSpatialScanningDrill(count: number, seed: number): CbatPromptQuestion[] {
  const rng = makeRng(seed);
  const out: CbatPromptQuestion[] = [];
  const size = 5;
  let tries = 0;
  while (out.length < count && tries < 300) {
    tries++;
    const cells = Array.from({ length: size }, () => Array(size).fill('.'));
    const startBottom = out.length % 2 === 0;
    const sr = startBottom ? size - 1 : 0;
    const sc = pickInt(rng, 0, 1);
    const tr = startBottom ? 0 : size - 1;
    const tc = pickInt(rng, 3, 4);
    cells[sr][sc] = 'S';
    cells[tr][tc] = 'T';

    let blocks = pickInt(rng, 5, 7);
    while (blocks > 0) {
      const r = pickInt(rng, 0, size - 1);
      const c = pickInt(rng, 0, size - 1);
      if (cells[r][c] === '.') {
        cells[r][c] = 'X';
        blocks--;
      }
    }
    const minSteps = shortestDistance(cells);
    if (minSteps === null || minSteps < 4) continue;

    const { options, answer } = uniqueNumericOptions(minSteps, rng, 3, 3);
    out.push({
      prompt: 'How many track steps (up/down/left/right, avoiding ✕) in the SHORTEST route from S to T?',
      visual: { type: 'grid', size, cells },
      options: options.map(o => `${o} steps`),
      answer,
      explain: `Moving horizontally/vertically around blocked tracks (✕), the shortest open route takes ${minSteps} steps.`,
    });
  }
  return out;
}

function buildInfoOrderingDrill(count: number, seed: number): CbatPromptQuestion[] {
  const rng = makeRng(seed);
  const tokensBase = ['★', '▲', '●', '■'];
  const out: CbatPromptQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const initial = shuffleWithRng(tokensBase, rng);
    const arr = [...initial];
    const stepLabels: string[] = [];
    const ruleCount = 3;
    for (let s = 0; s < ruleCount; s++) {
      const r = pickInt(rng, 0, 3);
      if (r === 0) {
        [arr[0], arr[3]] = [arr[3], arr[0]];
        stepLabels.push('Swap Position 1 and Position 4');
      } else if (r === 1) {
        [arr[1], arr[2]] = [arr[2], arr[1]];
        stepLabels.push('Swap Position 2 and Position 3');
      } else if (r === 2) {
        const last = arr.pop()!;
        arr.unshift(last);
        stepLabels.push('Rotate all tokens 1 step RIGHT');
      } else {
        const first = arr.shift()!;
        arr.push(first);
        stepLabels.push('Rotate all tokens 1 step LEFT');
      }
    }
    const targetPos = pickInt(rng, 1, 4);
    const correctSym = arr[targetPos - 1];
    const opts = [...tokensBase];
    out.push({
      prompt: `After applying Steps 1–3 in order, which symbol stands at Position ${targetPos}?`,
      visual: { type: 'rules', initial, steps: stepLabels },
      options: opts,
      answer: opts.indexOf(correctSym),
      explain: `Final yard order after all 3 steps is [${arr.join(' ')}], so Position ${targetPos} is ${correctSym}.`,
    });
  }
  return out;
}

const PERSONALITY_BANK: CbatPromptQuestion[] = [
  {
    prompt: 'A pointsman reports an abnormal metallic sound near Track 2 just 4 minutes before an express train arrives.',
    options: [
      'Immediately hold the express at the outer signal and inspect Track 2 before clearing.',
      'Allow the express at full speed since the panel shows green.',
      'Wait for the next shift Station Master to log the report.',
      'Clear the express at caution without telling control.',
    ],
    answer: 0,
    explain: 'Safety always overrides punctuality. Suspect track defects require holding the train and verifying before giving line-clear.',
  },
  {
    prompt: 'Control asks you to overtake an express ahead of a goods train, while an incoming passenger train is due on the adjacent loop.',
    options: [
      'Check overlap/isolation rules first; confirm track-circuit clearance visually and via panel before setting routes.',
      'Set both routes together without verifying overlap.',
      'Tell the incoming train driver verbally to slow down instead of setting signals.',
      'Delay both trains for 30 minutes even when track circuits are clear.',
    ],
    answer: 0,
    explain: 'Follow General & Subsidiary Rules (G&SR): verify route isolation, overlap, and track clearance systematically.',
  },
  {
    prompt: 'A sudden heavy storm trips the power and panel signal indicators flicker momentarily.',
    options: [
      'Inform Section Control immediately, switch to backup power/emergency protocol, and halt dispatch until aspect integrity is confirmed.',
      'Dispatch the waiting train using a hand wave only.',
      'Reset the relay room breaker repeatedly on your own without logging.',
      'Ignore the flicker if the weather clears in 2 minutes.',
    ],
    answer: 0,
    explain: 'In signal failures, communicate with Control, follow rule-book emergency authority procedures, and never assume safe aspects.',
  },
  {
    prompt: 'A junior cabinman misunderstands a track-blocking memo during shunting.',
    options: [
      'Politely stop shunting, repeat the exact track numbers back clearly, and confirm written acknowledgement.',
      'Shout over the phone and continue shunting anyway.',
      'Let the shunting crew decide which track looks free.',
      'Skip written exchange of private numbers to save 2 minutes.',
    ],
    answer: 0,
    explain: 'Clear closed-loop communication and mandatory private number/memo exchange prevent yard derailments.',
  },
  {
    prompt: 'While managing busy rush-hour platforms, a minor passenger dispute breaks out on Platform 1.',
    options: [
      'Alert RPF/GRP and Platform Inspector immediately while keeping full attention on train signalling & dispatch.',
      'Leave the control panel unattended to resolve the platform crowd personally.',
      'Pause all train operations across every platform until they leave.',
      'Ignore RPF and handle ticketing disputes from the ASM office.',
    ],
    answer: 0,
    explain: 'Delegate platform law-and-order to RPF/GRP so core signalling and operational vigilance never drops.',
  },
  {
    prompt: 'During handover at shift end, you notice an overdue caution order board that was not entered in the handover register.',
    options: [
      'Log the caution order completely, brief the relieving Station Master verbally & in writing, and cross-verify before signing off.',
      'Leave quickly because it happened in the previous shift.',
      'Mention it casually without writing it in the register.',
      'Assume the incoming loco pilot already knows about the caution.',
    ],
    answer: 0,
    explain: 'Complete written shift handovers protect incoming trains and maintain operational continuity.',
  },
  {
    prompt: 'You notice fatigue setting in mid-way through a quiet night shift between 02:00 and 04:00.',
    options: [
      'Stand up, walk briefly in the cabin, check the running train chart proactively, and stay strictly alert until relief.',
      'Rest your head near the desk since no train is expected for 25 minutes.',
      'Turn off cabin lights to relax your eyes.',
      'Ask a porter to watch the panel for you.',
    ],
    answer: 0,
    explain: 'Continuous personal vigilance is mandatory on duty—never delegate panel monitoring or lower alertness.',
  },
  {
    prompt: 'A loco pilot calls on VHF reporting weak visibility due to dense fog.',
    options: [
      'Issue fog signalman deployment check, confirm detonator placement status, and log visibility alerts to Control.',
      'Tell the pilot to maintain normal maximum sectional speed.',
      'Turn off VHF if reception is noisy.',
      'Skip fog register entries when trains are running late.',
    ],
    answer: 0,
    explain: 'Fog rules require deploying fog signalmen/detonators where prescribed and informing Section Control.',
  },
  {
    prompt: 'Under tight punctuality pressure, a supervisor hints to skip a routine brake-continuity check.',
    options: [
      'Polite refusal: ensure full joint TXR/Guard/Loco brake-continuity verification before issuing brake-power clearance.',
      'Skip the check only for goods trains, not passenger trains.',
      'Sign the clearance form first and inspect later.',
      'Agree verbally so punctuality statistics look better.',
    ],
    answer: 0,
    explain: 'Never compromise statutory safety checks under punctuality pressure.',
  },
  {
    prompt: 'Two alarms sound at once: an axle-counter failure on Line 3 and an ordinary phone call from the parcel office.',
    options: [
      'Handle the axle-counter safety alarm first (inform S&T/Control & protect Line 3), then address the parcel call.',
      'Answer the parcel office call first since it rang louder.',
      'Silence the axle-counter buzzer and inspect at shift end.',
      'Wait for another train to test if the axle counter clears itself.',
    ],
    answer: 0,
    explain: 'Triage strictly by safety priority: signalling & track-detection failures always take top precedence.',
  },
  {
    prompt: 'You spot a typographical error in a train caution speed restriction order handed to a Guard.',
    options: [
      'Recall the slip immediately, cancel it cleanly across all copies, and issue a freshly verified caution order.',
      'Overwrite a digit in pen without counter-signing.',
      'Let the Guard go and tell them the speed over radio later.',
      'Leave it as-is if the speed written is lower than actual.',
    ],
    answer: 0,
    explain: 'Never leave overwritten or ambiguous operating authorities; reissue clean, verified forms.',
  },
  {
    prompt: 'A newly joined Station Master asks for help understanding an unfamiliar non-interlocked emergency rule.',
    options: [
      'Walk through the exact G&SR clause together and verify practical understanding cleanly.',
      'Tell them to memorize it only when an emergency actually occurs.',
      'Handle it yourself without explaining so they do not slow you down.',
      'Give an approximate guess from memory without checking the manual.',
    ],
    answer: 0,
    explain: 'Reference official rule books and build team safety competence rather than guessing rules.',
  },
];

export function generateCbatDrill(batteryId: CbatBatteryId, seed = Date.now()): CbatPromptQuestion[] {
  const meta = CBAT_BATTERIES.find(b => b.id === batteryId) ?? CBAT_BATTERIES[0];
  switch (batteryId) {
    case 'intelligence':
      return buildIntelligenceDrill(meta.questionCount, seed);
    case 'selective_attention':
      return buildSelectiveAttentionDrill(meta.questionCount, seed);
    case 'spatial_scanning':
      return buildSpatialScanningDrill(meta.questionCount, seed);
    case 'info_ordering':
      return buildInfoOrderingDrill(meta.questionCount, seed);
    case 'personality': {
      const rng = makeRng(seed);
      return shuffleWithRng(PERSONALITY_BANK, rng)
        .slice(0, meta.questionCount)
        .map(item => {
          const correctText = item.options[item.answer];
          const shuffledOpts = shuffleWithRng(item.options, rng);
          return {
            ...item,
            options: shuffledOpts,
            answer: Math.max(0, shuffledOpts.indexOf(correctText)),
          };
        });
    }
  }
}

/**
 * Practice T-Score estimate centered around 50 (SD=10).
 * Real CBAT T-scores normalize against all candidates sitting your shift; this estimate
 * combines accuracy and response speed relative to the target pace so ≥ 42 tracks clean readiness.
 */
export function estimateCbatTScore(
  accuracyPct: number,
  avgTimeMs: number,
  targetMsPerQ: number
): number {
  const acc = Math.max(0, Math.min(100, accuracyPct));
  const accZ = (acc - 68) / 14;
  const speedRatio = targetMsPerQ > 0 && avgTimeMs > 0 ? (targetMsPerQ - avgTimeMs) / targetMsPerQ : 0;
  const speedZ = Math.max(-1.2, Math.min(1.5, speedRatio * 1.4));
  const raw = 50 + accZ * 8.5 + speedZ * 4.5;
  return Math.max(20, Math.min(80, Math.round(raw)));
}

export interface CbatReadinessSummary {
  passedCount: number;
  totalBatteries: number;
  latestByBattery: Partial<Record<CbatBatteryId, CbatHistoryEntry>>;
  cbt2BestPct: number | null;
  compositeScorePct: number | null;
  allQualified: boolean;
}

export function summarizeCbatReadiness(
  cbatHistory: CbatHistoryEntry[],
  examHistory: ExamHistoryEntry[]
): CbatReadinessSummary {
  const latestByBattery: Partial<Record<CbatBatteryId, CbatHistoryEntry>> = {};
  for (const entry of cbatHistory) {
    const id = entry.batteryId as CbatBatteryId;
    if (!latestByBattery[id]) latestByBattery[id] = entry;
  }

  let passedCount = 0;
  for (const b of CBAT_BATTERIES) {
    if (latestByBattery[b.id]?.passed) passedCount++;
  }

  const cbt2Entries = examHistory.filter(
    e => e.examId === 'rrb_ntpc' && e.sourceId.includes('cbt2')
  );
  let cbt2BestPct: number | null = null;
  for (const e of cbt2Entries) {
    if (e.maxScore > 0) {
      const pct = Math.max(0, Math.min(100, Math.round((e.score / e.maxScore) * 1000) / 10));
      if (cbt2BestPct === null || pct > cbt2BestPct) cbt2BestPct = pct;
    }
  }

  let compositeScorePct: number | null = null;
  if (cbt2BestPct !== null && passedCount > 0) {
    const sumT = CBAT_BATTERIES.reduce((s, b) => s + (latestByBattery[b.id]?.estimatedTScore ?? 42), 0);
    const avgCbatPct = Math.min(100, Math.max(0, ((sumT / CBAT_BATTERIES.length - 20) / 60) * 100));
    compositeScorePct = Math.round((0.7 * cbt2BestPct + 0.3 * avgCbatPct) * 10) / 10;
  }

  return {
    passedCount,
    totalBatteries: CBAT_BATTERIES.length,
    latestByBattery,
    cbt2BestPct,
    compositeScorePct,
    allQualified: passedCount === CBAT_BATTERIES.length,
  };
}
