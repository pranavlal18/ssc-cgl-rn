// Verified exam facts shared by the pattern guide, the mock builders and the
// regression tests. Sourced from the 2026-12-23 audit snapshot:
// M5_exam_pattern_audit_2026-12-23.md. Pure module (Node-testable).

import { RRB_WRONG_MARK } from './marks.ts';

export const EXAM_FACTS = {
  sscCgl2026Tier1: {
    patternKey: 'ssc_cgl_2026_tier1',
    totalQuestions: 100,
    totalMarks: 200,
    durationSec: 60 * 60,
    sectionCount: 4,
    questionsPerSection: 25,
    sectionDurationSec: 15 * 60,
    correctMark: 2,
    wrongMark: -0.5,
  },
  sscCgl2026Tier2: {
    patternKey: 'ssc_cgl_2026_tier2',
    paper1Questions: 150,
    paper1Marks: 450,
    paper1Minutes: 150,
    session1Minutes: 135,
    destMinutes: 15,
    sectionQuestions: [30, 30, 45, 25, 20],
    sectionMarks: [90, 90, 135, 75, 60],
    sectionMinutes: [30, 30, 40, 20, 15],
    wrongMarkMcq: -1,
    optionalPaperWrongMark: -0.5,
  },
  rrbNtpcGraduateCen062025Cbt1: {
    patternKey: 'rrb_ntpc_graduate_cen_06_2025_cbt1',
    notificationId: 'CEN 06/2025',
    totalQuestions: 100,
    durationSec: 90 * 60,
    sectionQuestions: [40, 30, 30],
    correctMark: 1,
    wrongMark: RRB_WRONG_MARK,
  },
  rrbNtpcGraduateCen062025Cbt2: {
    patternKey: 'rrb_ntpc_graduate_cen_06_2025_cbt2',
    notificationId: 'CEN 06/2025',
    totalQuestions: 120,
    durationSec: 90 * 60,
    sectionQuestions: [50, 35, 35],
    correctMark: 1,
    wrongMark: RRB_WRONG_MARK,
  },
  rrbStationMasterCen082026Cbt: {
    patternKey: 'rrb_station_master_cen_08_2026_cbt',
    notificationId: 'CEN 08/2026',
    totalQuestions: 100,
    durationSec: 120 * 60,
    sectionQuestions: [60, 20, 20],
    correctMark: 1,
    wrongMark: RRB_WRONG_MARK,
  },
  cbat: {
    patternKey: 'rrb_station_master_cbat_cen_06_2025_cen_08_2026',
    minTScore: 42,
    meritWeightPct: 30,
    cbtMeritWeightPct: 70,
    negativeMarking: false,
  },
} as const;
