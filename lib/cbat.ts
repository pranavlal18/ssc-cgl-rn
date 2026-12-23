import { CbatHistoryEntry, ExamHistoryEntry } from './stats';

export type CbatBatteryId =
  | 'intelligence'
  | 'selective_attention'
  | 'spatial_scanning'
  | 'info_ordering'
  | 'personality';

export type CbatDrillMode = 'sprint' | 'full';

export interface CbatBatteryMeta {
  id: CbatBatteryId;
  title: string;
  shortTitle: string;
  subtitle: string;
  questionCount: number;
  timeLimitSec: number;
  fullQuestionCount: number;
  fullTimeLimitSec: number;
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
    fullQuestionCount: 35,
    fullTimeLimitSec: 600,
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
    fullQuestionCount: 30,
    fullTimeLimitSec: 480,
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
    fullQuestionCount: 40,
    fullTimeLimitSec: 480,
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
    fullQuestionCount: 25,
    fullTimeLimitSec: 600,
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
    fullQuestionCount: 35,
    fullTimeLimitSec: 720,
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
  {
    prompt: 'A fire alarm sounds in the Parcel Office beside Platform 1 while a passenger train is berthing.',
    options: [
      'Alert fire services and RPF, halt unsafe train movements if smoke nears the track, and guide orderly evacuation.',
      'Dispatch the train normally first to clear the crowd without raising an alarm.',
      'Inspect the parcel office alone before notifying anyone.',
      'Mute public announcements so passengers do not notice.',
    ],
    answer: 0,
    explain: 'Immediate emergency alerting and protecting both passengers and tracks are mandatory.',
  },
  {
    prompt: 'During shift handover you notice an unverified Block Instrument entry from the previous shift.',
    options: [
      'Reconcile the Train Signal Register and control chart with the outgoing SM before signing Charge.',
      'Sign quickly and check the register later at night.',
      'Overwrite the old entry to match the current clock.',
      'Ignore it if both lines look clear outside the window.',
    ],
    answer: 0,
    explain: 'Never accept Block Charge without reconciling every Train Signal Register discrepancy.',
  },
  {
    prompt: 'A level-crossing Gateman reports that the gate boom is jammed halfway down on a busy line.',
    options: [
      'Keep affected signals at danger, advise approaching trains per rule, and alert S&T/Control immediately.',
      'Ask the Gateman to wave trains past informally.',
      'Lower the signal anyway since road traffic is usually light.',
      'Wait 20 minutes to see if the boom loosens by itself.',
    ],
    answer: 0,
    explain: 'An unprotected level crossing requires stopping/cautioning trains and immediate fault escalation.',
  },
  {
    prompt: 'High wind warnings arrive while overhead OHE maintenance blocks are active nearby.',
    options: [
      'Brief staff, verify block protection clamps and OHE permit status, and keep emergency contacts ready.',
      'Assume engineering staff automatically stopped work.',
      'Continue routine operations unless boards start falling.',
      'Cancel signals without coordinating with Traction Power Control.',
    ],
    answer: 0,
    explain: 'Proactive coordination across Station, Engineering, and TPC prevents weather-related accidents.',
  },
  {
    prompt: 'An anxious passenger misses a connecting train due to an unannounced platform change.',
    options: [
      'Listen calmly, verify ticket endorsement rules, and help arrange permissible next-train travel.',
      'Blame the passenger for not watching the display board.',
      'Refuse to speak and point vaguely to the enquiry counter.',
      'Argue that platform displays belong to another department.',
    ],
    answer: 0,
    explain: 'Calm empathy paired with rule-compliant assistance resolves passenger grievances effectively.',
  },
  {
    prompt: 'You spot an inadvertent clerical mistake in yesterday’s Station Log Book affecting no train safety.',
    options: [
      'Make a dated, initialed corrective remark without erasing or tearing pages, and inform the supervisor.',
      'Use correction fluid so the register looks spotless.',
      'Tear out the page and rewrite it neatly.',
      'Leave it untouched hoping nobody audits the register.',
    ],
    answer: 0,
    explain: 'Official railway registers must never be erased, whitened, or torn; strike neatly and initial.',
  },
  {
    prompt: 'A Guard reports a minor hot-axle smell on Coach 5 of an incoming express entering the station.',
    options: [
      'Stop the train cleanly, advise TXR/Control immediately, and prohibit onward movement until certified fit.',
      'Let the train proceed to the next junction to avoid detention.',
      'Pour cold water on the axle box and clear the signal.',
      'Record it for the end-of-day report only.',
    ],
    answer: 0,
    explain: 'Hot axles can trigger derailments; immediate examination and fitness clearance are non-negotiable.',
  },
  {
    prompt: 'A Pointsman on night duty looks dizzy and unable to focus near the yard panel.',
    options: [
      'Relieve him from safety-critical duty immediately, arrange medical aid, and notify Control for qualified relief.',
      'Tell him to drink tea and finish the remaining 2 hours.',
      'Ask him to sit by the active points alone.',
      'Handle panel and outdoor clamping alone without informing Control.',
    ],
    answer: 0,
    explain: 'Impaired alertness in safety staff must be escalated and relieved immediately.',
  },
  {
    prompt: 'You find an unattended suspicious bag near the foot-over-bridge stairs during evening peak.',
    options: [
      'Cordon the area politely, alert RPF/GRP immediately, and make calm public safety announcements.',
      'Open the bag yourself to check for a name tag.',
      'Carry it into the Station Master office for safekeeping.',
      'Ignore it unless someone complains.',
    ],
    answer: 0,
    explain: 'Never disturb unattended items; cordon, alert RPF/GRP, and manage crowd distance calmly.',
  },
  {
    prompt: 'Two incoming trains approach overlapping platform routes within 4 minutes; a clerk suggests skipping interlocking checks.',
    options: [
      'Hold firm on standard interlocking clearances even if one train waits 3 minutes.',
      'Skip the check once to protect punctuality.',
      'Let the clerk sign a private note taking blame.',
      'Divert a train to an unverified loop line without Control consent.',
    ],
    answer: 0,
    explain: 'Standard interlocking clearances supersede minor punctuality delays every time.',
  },
  {
    prompt: 'The overhead traction wire trips and sparks briefly near Platform 2 during light rain.',
    options: [
      'Stop movements under the affected section, inform Traction Power Control immediately, and keep crowds back.',
      'Send a porter with a wooden stick to inspect the wire.',
      'Dispatch the waiting electric train to test if power returns.',
      'Ignore the trip since lights inside the office stayed on.',
    ],
    answer: 0,
    explain: 'High-voltage OHE trips require immediate TPC isolation and crowd safety control.',
  },
  {
    prompt: 'A passenger faints on Platform 3 just as an express train is scheduled to depart.',
    options: [
      'Summon station medical aid/ambulance, coordinate RPF crowd space, and manage safe train dispatch without ignoring the patient.',
      'Step over the crowd and clear the signal first.',
      'Leave the station panel unattended for 30 minutes.',
      'Tell other passengers to move the patient outside the gate.',
    ],
    answer: 0,
    explain: 'Coordinate medical response via staff/RPF while keeping safety-critical station duties covered.',
  },
  {
    prompt: 'During dense monsoon waterlogging, water rises close to rail-head level near the home signal.',
    options: [
      'Suspend unsafe speed/movement, inform Engineering and Section Control, and follow flood-patrol safety limits.',
      'Allow trains to splash through at full speed to prevent stalling.',
      'Only restrict goods trains and pass passenger trains normally.',
      'Switch off the track-circuit alarm until rain stops.',
    ],
    answer: 0,
    explain: 'Water near rail-head conceals washouts and shorts track circuits; strictly enforce monsoon rules.',
  },
  {
    prompt: 'An influential VIP asks you to hold a scheduled express for 15 minutes for a late relative.',
    options: [
      'Politely decline and explain that train schedules cannot be altered for personal requests without official Control orders.',
      'Hold the train secretly and log it as a signal failure.',
      'Turn off the platform clock to disguise the delay.',
      'Argue loudly in front of passengers.',
    ],
    answer: 0,
    explain: 'Maintain polite neutrality, honesty in logs, and strict adherence to official operating schedules.',
  },
  {
    prompt: 'You receive conflicting oral instructions from two supervisors regarding a freight shunting movement.',
    options: [
      'Pause shunting safely, seek clear written/logged confirmation from Section Control, and resume only once unambiguous.',
      'Follow whichever supervisor spoke more recently.',
      'Proceed with shunting slowly while deciding.',
      'Let the shunting jamadar guess the safer line.',
    ],
    answer: 0,
    explain: 'Never execute ambiguous safety instructions; halt, clarify, and log the final authority.',
  },
  {
    prompt: 'A vendor on the platform accidentally drops glass bottles near the yellow safety line.',
    options: [
      'Restrict access immediately, summon housekeeping to clear debris safely, and warn passengers on the PA system.',
      'Wait until the next shift cleaning round.',
      'Sweep glass onto the live track bed.',
      'Ignore it once the next train arrives.',
    ],
    answer: 0,
    explain: 'Prevent slips and track hazards promptly with safe cleanup and passenger warning.',
  },
  {
    prompt: 'The electronic token/block phone goes dead mid-dispatch between two stations.',
    options: [
      'Immediately switch to the prescribed communication-failure rules and issue proper written authorities.',
      'Send the train without authority since the track is normally single-direction.',
      'Use a passenger’s mobile phone casually to clear line-clear.',
      'Delete the dispatch timestamp until the phone works.',
    ],
    answer: 0,
    explain: 'Communication failure triggers strict G&SR written-authority procedures to prevent collisions.',
  },
  {
    prompt: 'A colleague arrives noticeably smelling of alcohol just before taking over a night safety panel.',
    options: [
      'Refuse to hand over Charge, inform the senior supervisor/Control immediately, and keep the station safely staffed.',
      'Hand over Charge quietly so they do not lose their job.',
      'Offer them black coffee and let them run the panel.',
      'Switch seats with them only during slow hours.',
    ],
    answer: 0,
    explain: 'Zero-tolerance sobriety rules protect lives; never transfer safety Charge to an intoxicated person.',
  },
  {
    prompt: 'A loud quarrel breaks out between two staff members inside the busy Station Master room.',
    options: [
      'Intervene calmly to restore silence around the panel, keep safety focus uninterrupted, and address the dispute privately after handover.',
      'Join the argument loudly to assert authority.',
      'Walk out of the panel room until they finish.',
      'Record the quarrel and post it online.',
    ],
    answer: 0,
    explain: 'Operating cabins require quiet, focused discipline; resolve interpersonal disputes professionally offline.',
  },
  {
    prompt: 'You notice a loose sleeper bolt while walking past a yard siding during routine inspection.',
    options: [
      'Mark the exact location, alert P-Way/Engineering immediately, and impose required protection on the siding.',
      'Wait until a train reports vibration.',
      'Tighten it loosely using a spare wrench and tell nobody.',
      'Ignore sidings since main lines are more important.',
    ],
    answer: 0,
    explain: 'Even siding defects must be promptly reported to P-Way and protected until repaired.',
  },
  {
    prompt: 'An unscheduled festival crowd unexpectedly doubles passenger density on a narrow platform.',
    options: [
      'Coordinate RPF/GRP crowd holding at entry gates, spread passengers via announcements, and approach arriving trains cautiously.',
      'Close the station exit gates while letting more enter.',
      'Cancel announcements so crowds stay quiet.',
      'Stand back and let people spill onto the track.',
    ],
    answer: 0,
    explain: 'Active crowd flow control, gate regulation, and RPF coordination prevent platform stampedes.',
  },
  {
    prompt: 'A loco pilot reports cattle straying onto the up-main line 2 km ahead of the station.',
    options: [
      'Advise Section Control and approaching trains immediately with caution warnings, and alert RPF/track staff to clear the line.',
      'Ignore it because trains have horns.',
      'Hold all down-line trains but clear up-line trains at full speed.',
      'Log it only if a train strikes an animal.',
    ],
    answer: 0,
    explain: 'Immediate caution advisories reduce collision risk and allow safe line clearance.',
  },
];

export function generateCbatDrill(
  batteryId: CbatBatteryId,
  seed = Date.now(),
  mode: CbatDrillMode = 'sprint'
): CbatPromptQuestion[] {
  const meta = CBAT_BATTERIES.find(b => b.id === batteryId) ?? CBAT_BATTERIES[0];
  const count = mode === 'full' ? meta.fullQuestionCount : meta.questionCount;
  switch (batteryId) {
    case 'intelligence':
      return buildIntelligenceDrill(count, seed);
    case 'selective_attention':
      return buildSelectiveAttentionDrill(count, seed);
    case 'spatial_scanning':
      return buildSpatialScanningDrill(count, seed);
    case 'info_ordering':
      return buildInfoOrderingDrill(count, seed);
    case 'personality': {
      const rng = makeRng(seed);
      return shuffleWithRng(PERSONALITY_BANK, rng)
        .slice(0, count)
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
 * Illustrative practice T-score estimate centered around 50 (SD=10).
 * Official CBAT T-scores normalize against the candidates who appeared in the
 * test (cohort mean/SD), which this app cannot know. This estimate only
 * combines local accuracy and response speed for practice feedback; it is not
 * an official score or a qualification prediction.
 */
export function estimateCbatTScore(
  accuracyPct: number,
  avgTimeMs: number,
  targetMsPerQ: number
): number {
  const acc = Number.isFinite(accuracyPct) ? Math.max(0, Math.min(100, accuracyPct)) : 0;
  const avg = Number.isFinite(avgTimeMs) && avgTimeMs > 0 ? avgTimeMs : 0;
  const target = Number.isFinite(targetMsPerQ) && targetMsPerQ > 0 ? targetMsPerQ : 0;
  const accZ = (acc - 68) / 14;
  const speedRatio = target > 0 && avg > 0 ? (target - avg) / target : 0;
  const speedZ = Math.max(-1.2, Math.min(1.5, speedRatio * 1.4));
  const raw = 50 + accZ * 8.5 + speedZ * 4.5;
  return Math.max(20, Math.min(80, Math.round(Number.isFinite(raw) ? raw : 50)));
}

export interface CbatReadinessSummary {
  /** Practice batteries whose illustrative estimate is at/above the T=42 target. */
  passedCount: number;
  totalBatteries: number;
  latestByBattery: Partial<Record<CbatBatteryId, CbatHistoryEntry>>;
  cbt2BestPct: number | null;
  /** Illustrative mix of the real CBT-2 percentage and practice CBAT estimates - never official merit. */
  compositeScorePct: number | null;
  allQualified: boolean;
}

export function summarizeCbatReadiness(
  cbatHistory: CbatHistoryEntry[],
  examHistory: ExamHistoryEntry[]
): CbatReadinessSummary {
  const latestByBattery: Partial<Record<CbatBatteryId, CbatHistoryEntry>> = {};
  for (const entry of cbatHistory) {
    if (!entry || typeof entry !== 'object') continue;
    const id = entry.batteryId as CbatBatteryId;
    if (!latestByBattery[id]) latestByBattery[id] = entry;
  }

  let passedCount = 0;
  for (const b of CBAT_BATTERIES) {
    if (latestByBattery[b.id]?.passed) passedCount++;
  }

  const cbt2Entries = examHistory.filter(
    e => e && e.examId === 'rrb_ntpc' && typeof e.sourceId === 'string' && e.sourceId.includes('cbt2')
  );
  let cbt2BestPct: number | null = null;
  for (const e of cbt2Entries) {
    if (Number.isFinite(e.score) && Number.isFinite(e.maxScore) && e.maxScore > 0) {
      const pct = Math.max(0, Math.min(100, Math.round((e.score / e.maxScore) * 1000) / 10));
      if (cbt2BestPct === null || pct > cbt2BestPct) cbt2BestPct = pct;
    }
  }

  let compositeScorePct: number | null = null;
  if (cbt2BestPct !== null && passedCount > 0) {
    const sumT = CBAT_BATTERIES.reduce((s, b) => {
      const t = latestByBattery[b.id]?.estimatedTScore;
      const safeT = typeof t === 'number' && Number.isFinite(t) ? Math.max(20, Math.min(80, t)) : 42;
      return s + safeT;
    }, 0);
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
