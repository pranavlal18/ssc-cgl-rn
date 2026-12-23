import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXAM_FACTS } from './examFacts.ts';

interface PatternSection {
  id: string;
  session?: string;
  name: string;
  questions: number;
  marks: number;
  minutes: number;
  timerMin?: number;
  qualifying?: boolean;
  indicative?: boolean;
}

interface PatternPaper {
  id: string;
  name: string;
  questions: number;
  marks: number;
  minutes: number;
  restrictedTo?: string;
  note: string;
}

interface Pattern {
  id: string;
  name: string;
  title: string;
  tagline: string;
  cycle: string;
  patternKey: string;
  notificationId: string;
  noticeDate?: string | null;
  noticeUrl?: string;
  sourceRef?: string;
  auditDate?: string;
  stats?: { label: string; value: string }[];
  totalQuestions: number;
  totalMarks: number;
  durationMin: number;
  qualifying: boolean;
  correctMark?: number;
  wrongMark?: number;
  provisional?: boolean;
  markScheme: string;
  sections: PatternSection[];
  papers?: PatternPaper[];
  notes: string[];
}

const DATA = JSON.parse(
  readFileSync(new URL('../assets/data/strategy.json', import.meta.url), 'utf8')
) as { patterns: Pattern[] };
const PATTERNS = DATA.patterns;
const byKey = new Map(PATTERNS.map(p => [p.patternKey, p]));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const notes = (p: Pattern) => p.notes.join('\n');

function pattern(key: string): Pattern {
  const p = byKey.get(key);
  assert.ok(p, `missing pattern ${key}`);
  return p;
}

test('every pattern is versioned by its notice/CEN identifier', () => {
  const keys = PATTERNS.map(p => p.patternKey);
  assert.equal(new Set(keys).size, keys.length, 'pattern keys are unique');
  assert.deepEqual(keys.sort(), [
    'rrb_ntpc_graduate_cen_06_2025_cbt1',
    'rrb_ntpc_graduate_cen_06_2025_cbt2',
    'rrb_station_master_cbat_cen_06_2025_cen_08_2026',
    'rrb_station_master_cen_08_2026_cbt',
    'ssc_cgl_2026_tier1',
    'ssc_cgl_2026_tier2',
  ]);
  for (const p of PATTERNS) {
    assert.ok(p.notificationId.length > 0, `${p.id} notification id`);
    assert.match(p.noticeUrl ?? '', /^https:\/\//, `${p.id} notice url`);
    assert.ok((p.sourceRef ?? '').length > 0, `${p.id} source ref`);
    assert.equal(p.auditDate, '2026-12-23', `${p.id} audit date`);
    assert.ok(p.sections.length > 0, `${p.id} sections`);
  }
});

test('every pattern duration equals its section time plan', () => {
  for (const p of PATTERNS) {
    assert.equal(sum(p.sections.map(s => s.minutes)), p.durationMin, `${p.id} duration`);
  }
});

test('SSC CGL 2026 Tier-I: 100 Q, 200 marks, 60 min, four 15-min subject timers', () => {
  const p = pattern(EXAM_FACTS.sscCgl2026Tier1.patternKey);
  const f = EXAM_FACTS.sscCgl2026Tier1;
  assert.equal(p.totalQuestions, f.totalQuestions);
  assert.equal(p.totalMarks, f.totalMarks);
  assert.equal(p.durationMin, f.durationSec / 60);
  assert.equal(p.sections.length, f.sectionCount);
  assert.equal(p.sections.length, 4);
  for (const s of p.sections) {
    assert.equal(s.questions, f.questionsPerSection);
    assert.equal(s.marks, 50);
    assert.equal(s.minutes, 15);
    assert.equal(s.timerMin, 15, `${s.id} official section timer`);
  }
  assert.deepEqual(p.sections.map(s => s.questions), [25, 25, 25, 25]);
  assert.match(p.markScheme, /\+2/);
  assert.match(p.markScheme, /−0\.5/);
  assert.equal(p.correctMark, 2);
  assert.equal(p.wrongMark, -0.5);
  assert.match(notes(p), /separately timed 15-minute block/);
  assert.equal(p.qualifying, true);
});

test('SSC CGL 2026 Tier-II Paper-I: structure, timers, marks, negative marking and CKT/DEST', () => {
  const p = pattern(EXAM_FACTS.sscCgl2026Tier2.patternKey);
  const f = EXAM_FACTS.sscCgl2026Tier2;
  assert.deepEqual(p.sections.map(s => s.id), ['math', 'reasoning', 'english', 'ga', 'computer', 'dest']);
  assert.deepEqual(p.sections.slice(0, 5).map(s => s.questions), [...f.sectionQuestions]);
  assert.deepEqual(p.sections.slice(0, 5).map(s => s.marks), [...f.sectionMarks]);
  assert.deepEqual(p.sections.slice(0, 5).map(s => s.minutes), [...f.sectionMinutes]);
  assert.equal(p.sections.find(s => s.id === 'computer')?.qualifying, true);
  assert.equal(p.sections.find(s => s.id === 'dest')?.qualifying, true);
  assert.equal(p.sections.find(s => s.id === 'dest')?.minutes, f.destMinutes);
  assert.equal(sum([...f.sectionMinutes]) + f.destMinutes, p.durationMin);
  assert.equal(p.totalMarks, f.paper1Marks);
  assert.match(p.markScheme, /−1 wrong/);
  assert.equal(p.correctMark, 3);
  assert.equal(p.wrongMark, -1);
  assert.match(notes(p), /qualified separately/);
  assert.match(notes(p), /CKT and DEST are mandatory and qualifying/);
});

test('SSC CGL Tier-II optional Papers II and III are restricted to eligible posts', () => {
  const p = pattern(EXAM_FACTS.sscCgl2026Tier2.patternKey);
  const paper1 = p.papers?.find(x => x.id === 'paper1');
  const paper2 = p.papers?.find(x => x.id === 'paper2');
  const paper3 = p.papers?.find(x => x.id === 'paper3');
  assert.ok(paper1 && paper2 && paper3);
  assert.equal(paper1.restrictedTo, 'All posts');
  assert.match(paper2.restrictedTo ?? '', /JSO/);
  assert.match(paper2.restrictedTo ?? '', /Statistical Investigator/);
  assert.match(paper3.restrictedTo ?? '', /Assistant Audit Officer/);
  assert.match(paper3.restrictedTo ?? '', /Accounts Officer/);
  for (const paper of [paper2, paper3]) {
    assert.equal(paper.questions, 100);
    assert.equal(paper.marks, 200);
    assert.equal(paper.minutes, 120);
    assert.match(paper.note, /−0\.5/);
  }
});

test('RRB NTPC Graduate CBT-1 (CEN 06/2025) keeps 100 Q / 90 min / 40-30-30 / +1 −1/3', () => {
  const p = pattern(EXAM_FACTS.rrbNtpcGraduateCen062025Cbt1.patternKey);
  const f = EXAM_FACTS.rrbNtpcGraduateCen062025Cbt1;
  assert.equal(p.notificationId, 'CEN 06/2025');
  assert.match(p.title, /CEN 06\/2025/);
  assert.equal(p.totalQuestions, f.totalQuestions);
  assert.equal(p.durationMin, f.durationSec / 60);
  assert.deepEqual(p.sections.map(s => s.questions), [...f.sectionQuestions]);
  assert.equal(p.sections.reduce((n, s) => n + s.marks, 0), 100);
  for (const s of p.sections) assert.equal(s.indicative, true, `${s.id} indicative`);
  assert.match(p.markScheme, /\+1/);
  assert.match(p.markScheme, /−1\/3/);
  assert.equal(p.correctMark, 1);
  assert.ok(Math.abs((p.wrongMark ?? 0) + 1 / 3) < 1e-12);
  assert.match(notes(p), /indicative/);
  assert.equal(p.qualifying, true);
});

test('RRB NTPC Graduate CBT-2 (CEN 06/2025 SM/TA) keeps 120 Q / 90 min / 50-35-35', () => {
  const p = pattern(EXAM_FACTS.rrbNtpcGraduateCen062025Cbt2.patternKey);
  const f = EXAM_FACTS.rrbNtpcGraduateCen062025Cbt2;
  assert.equal(p.notificationId, 'CEN 06/2025');
  assert.match(p.title, /CEN 06\/2025/);
  assert.match(p.title, /Station Master \/ Traffic Assistant/);
  assert.equal(p.totalQuestions, f.totalQuestions);
  assert.equal(p.durationMin, f.durationSec / 60);
  assert.deepEqual(p.sections.map(s => s.questions), [...f.sectionQuestions]);
  for (const s of p.sections) assert.equal(s.indicative, true);
  assert.match(notes(p), /not the standalone Station Master CEN 08\/2026/);
  assert.match(notes(p), /70% CBT-2 \+ 30% CBAT/);
});

test('Standalone Station Master CEN 08/2026 CBT: 100 Q / 120 min / 60-20-20 / +1 −1/3', () => {
  const p = pattern(EXAM_FACTS.rrbStationMasterCen082026Cbt.patternKey);
  const f = EXAM_FACTS.rrbStationMasterCen082026Cbt;
  assert.equal(p.notificationId, 'CEN 08/2026');
  assert.equal(p.totalQuestions, f.totalQuestions);
  assert.equal(p.durationMin, f.durationSec / 60);
  assert.deepEqual(p.sections.map(s => s.questions), [...f.sectionQuestions]);
  assert.equal(p.sections.reduce((n, s) => n + s.marks, 0), 100);
  for (const s of p.sections) assert.equal(s.indicative, true);
  assert.match(p.markScheme, /\+1/);
  assert.match(p.markScheme, /−1\/3/);
  assert.equal(p.correctMark, 1);
  assert.ok(Math.abs((p.wrongMark ?? 0) + 1 / 3) < 1e-12);
  assert.match(notes(p), /CBAT follows the CBT/);
  assert.match(notes(p), /separate recruitment from NTPC Graduate CEN 06\/2025 CBT-2/);
  assert.equal(p.provisional, true, 'CEN 08/2026 stays marked provisional');
  assert.match(notes(p), /Verify CEN 08\/2026 directly/);
});

test('standalone CEN 08/2026 profile is distinct from the NTPC CBT-2 profile', () => {
  const sm = pattern(EXAM_FACTS.rrbStationMasterCen082026Cbt.patternKey);
  const cbt2 = pattern(EXAM_FACTS.rrbNtpcGraduateCen062025Cbt2.patternKey);
  assert.notEqual(sm.id, cbt2.id);
  assert.notEqual(sm.patternKey, cbt2.patternKey);
  assert.notEqual(sm.durationMin, cbt2.durationMin);
  assert.notDeepEqual(sm.sections.map(s => s.questions), cbt2.sections.map(s => s.questions));
  assert.doesNotMatch(cbt2.title, /CEN 08\/2026/);
  assert.doesNotMatch(sm.title, /CBT-2/);
});

test('CBAT keeps the official T-score/merit rules and never claims a local T-score is official', () => {
  const p = pattern(EXAM_FACTS.cbat.patternKey);
  assert.equal(p.notificationId, 'CEN 06/2025 & CEN 08/2026');
  assert.deepEqual(p.stats?.find(s => s.label === 'Min T-Score'), { label: 'Min T-Score', value: '42' });
  assert.match(p.markScheme, /No negative marking/);
  assert.match(p.markScheme, /T-score ≥ 42/);
  assert.match(p.markScheme, /30%/);
  assert.match(notes(p), /T = 50 \+ 10/);
  assert.match(notes(p), /cohort mean and standard deviation/);
  assert.match(notes(p), /six scores/);
  assert.match(notes(p), /No category relaxation/);
  assert.match(notes(p), /never an official pass prediction/);
  assert.match(notes(p), /practice designs, not official RDSO formats/);
  assert.match(notes(p), /70% CBT \(CBT-2 for the NTPC SM\/TA route\) \+ 30% CBAT/);
});

test('EXAM_FACTS stays internally consistent', () => {
  assert.equal(EXAM_FACTS.cbat.minTScore, 42);
  assert.equal(EXAM_FACTS.cbat.meritWeightPct + EXAM_FACTS.cbat.cbtMeritWeightPct, 100);
  assert.equal(EXAM_FACTS.rrbNtpcGraduateCen062025Cbt1.sectionQuestions.reduce((a, b) => a + b, 0), 100);
  assert.equal(EXAM_FACTS.rrbNtpcGraduateCen062025Cbt2.sectionQuestions.reduce((a, b) => a + b, 0), 120);
  assert.equal(EXAM_FACTS.rrbStationMasterCen082026Cbt.sectionQuestions.reduce((a, b) => a + b, 0), 100);
  assert.ok(Math.abs(EXAM_FACTS.rrbNtpcGraduateCen062025Cbt1.wrongMark + 1 / 3) < 1e-12);
});

test('historical PYQ exam ids and cycle metadata are untouched by pattern changes', () => {
  const pyq = JSON.parse(
    readFileSync(new URL('../assets/data/pyq.json', import.meta.url), 'utf8')
  ) as { exams: { id: string; name: string; category?: string; paper_type?: string }[] };
  const pyqIds = new Set(pyq.exams.map(e => e.id));
  assert.equal(pyqIds.size, pyq.exams.length, 'PYQ exam ids are unique');
  for (const e of pyq.exams) {
    assert.ok(e.id.length > 0);
    assert.ok(e.name.length > 0);
  }
  for (const p of PATTERNS) {
    assert.ok(!pyqIds.has(p.id), `${p.id} must not overwrite a PYQ exam`);
    assert.ok(!pyqIds.has(p.patternKey), `${p.patternKey} must not overwrite a PYQ exam`);
  }
});
