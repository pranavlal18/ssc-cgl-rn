import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { PATTERNS, STRATEGY_META } from '../../lib/strategy';
import { simulateScore } from '../../lib/stats';
import { RRB_WRONG_MARK, formatMarkValue } from '../../lib/marks';
import { useAppStore } from '../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';

type IoniconName = keyof typeof Ionicons.glyphMap;

const SECTION_ICONS: Record<string, IoniconName> = {
  reasoning: 'git-network-outline',
  ga: 'earth-outline',
  quant: 'calculator-outline',
  english: 'language-outline',
  math: 'calculator-outline',
  computer: 'desktop-outline',
};

export default function ExamPatternScreen() {
  const router = useRouter();
  const examProfile = useAppStore(s => s.examProfile);
  const setExamProfile = useAppStore(s => s.setExamProfile);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const [patternId, setPatternId] = useState<string>(() =>
    examProfile.activeExam === 'rrb_ntpc_sm' ? 'rrb_cbt1' : 'tier1'
  );
  const [expanded, setExpanded] = useState<string | null>(null);
  const [accuracy, setAccuracy] = useState<number>(75);

  const pattern = useMemo(
    () => PATTERNS.find(p => p.id === patternId) ?? PATTERNS[0],
    [patternId]
  );

  const isRrbSim = pattern?.id === 'rrb_cbt1' || pattern?.id === 'rrb_cbt2' || pattern?.id === 'rrb_cbat';
  const simMaxMarks = pattern?.id === 'rrb_cbt2' ? 120 : pattern?.id === 'rrb_cbt1' ? 100 : 200;
  const simQuestions = pattern?.id === 'rrb_cbt2' ? 120 : 100;
  const simCorrect = isRrbSim ? 1 : 2;
  const simWrong = isRrbSim ? RRB_WRONG_MARK : -0.5;
  const simTarget =
    pattern?.id === 'rrb_cbt2'
      ? examProfile.rrbCbt2Target
      : pattern?.id === 'rrb_cbt1'
        ? examProfile.rrbCbt1Target
        : examProfile.sscTarget;

  const plan = useMemo(
    () => simulateScore(simTarget, accuracy, simQuestions, simCorrect, simWrong),
    [simTarget, accuracy, simQuestions, simCorrect, simWrong]
  );

  const stepTarget = (delta: number) => {
    const next = Math.max(0, Math.min(simMaxMarks, simTarget + delta));
    if (pattern?.id === 'rrb_cbt2') setExamProfile({ rrbCbt2Target: next });
    else if (pattern?.id === 'rrb_cbt1') setExamProfile({ rrbCbt1Target: next });
    else setExamProfile({ sscTarget: next });
  };

  const stepAccuracy = (delta: number) => {
    setAccuracy(a => Math.max(25, Math.min(100, a + delta)));
  };

  if (!pattern) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Pattern data is unavailable.</Text>
      </View>
    );
  }

  const showTabs = PATTERNS.length > 1;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {showTabs && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {PATTERNS.map(p => {
            const active = p.id === pattern.id;
            return (
              <TouchableOpacity
                key={p.id}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => {
                  setPatternId(p.id);
                  setExpanded(p.sections[0]?.id ?? null);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{p.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <View style={styles.overviewCard}>
        <Text style={styles.overviewTitle}>{pattern.title}</Text>
        <Text style={styles.overviewTagline}>{pattern.tagline}</Text>
        <View style={styles.statGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{pattern.totalQuestions}</Text>
            <Text style={styles.statLabel}>Questions</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{pattern.totalMarks}</Text>
            <Text style={styles.statLabel}>Marks</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{pattern.durationMin}</Text>
            <Text style={styles.statLabel}>Minutes</Text>
          </View>
        </View>
        <View style={styles.markBox}>
          <Ionicons name="pricetag-outline" size={15} color="#1e3a8a" />
          <Text style={styles.markText}>{pattern.markScheme}</Text>
        </View>
        {pattern.qualifying && (
          <View style={styles.qualRow}>
            <Ionicons name="information-circle-outline" size={14} color="#6b7280" />
            <Text style={styles.qualText} numberOfLines={3}>
              {pattern.notes[0] ?? 'Qualifying in nature.'}
            </Text>
          </View>
        )}
      </View>

      <Text style={styles.sectionHeading}>Sections & Time Plan</Text>
      {pattern.sections.map(sec => {
        const open = expanded === sec.id;
        const icon = SECTION_ICONS[sec.id] ?? 'layers-outline';
        return (
          <View key={sec.id} style={styles.secCard}>
            <TouchableOpacity
              style={styles.secHeader}
              onPress={() => setExpanded(open ? null : sec.id)}
              activeOpacity={0.8}
            >
              <View style={styles.secIcon}>
                <Ionicons name={icon} size={20} color={theme.primary} />
              </View>
              <View style={styles.secTitleWrap}>
                <Text style={styles.secName}>{sec.name}</Text>
                {sec.session ? <Text style={styles.secSession}>{sec.session}</Text> : null}
                <Text style={styles.secMeta}>
                  {sec.questions} Q · {sec.marks} marks · {sec.minutes} min
                </Text>
              </View>
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={theme.textMuted} />
            </TouchableOpacity>
            {open && (
              <View style={styles.secBody}>
                <Text style={styles.secLabel}>{"What's asked"}</Text>
                <Text style={styles.secText}>{sec.focus}</Text>
                <Text style={styles.secLabel}>Strategy</Text>
                <Text style={styles.secText}>{sec.strategy}</Text>
                {(sec.id === 'quant' || sec.id === 'math') && (
                  <TouchableOpacity
                    style={styles.secLink}
                    onPress={() => router.push('/study/aptitude/quant' as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secLinkText}>Practice Quantitative Aptitude</Text>
                    <Ionicons name="arrow-forward" size={14} color={theme.primary} />
                  </TouchableOpacity>
                )}
                {sec.id === 'reasoning' && (
                  <TouchableOpacity
                    style={styles.secLink}
                    onPress={() => router.push('/study/aptitude/reasoning' as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secLinkText}>Practice Reasoning</Text>
                    <Ionicons name="arrow-forward" size={14} color={theme.primary} />
                  </TouchableOpacity>
                )}
                {sec.id === 'english' && (
                  <TouchableOpacity
                    style={styles.secLink}
                    onPress={() => router.push('/topics/english' as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secLinkText}>English question bank</Text>
                    <Ionicons name="arrow-forward" size={14} color={theme.primary} />
                  </TouchableOpacity>
                )}
                {sec.id === 'ga' && (
                  <TouchableOpacity
                    style={styles.secLink}
                    onPress={() => router.push('/(tabs)/topics')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secLinkText}>GK topics</Text>
                    <Ionicons name="arrow-forward" size={14} color={theme.primary} />
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        );
      })}

      {pattern.papers && pattern.papers.length > 0 && (
        <>
          <Text style={styles.sectionHeading}>Papers</Text>
          {pattern.papers.map(paper => (
            <View key={paper.id} style={styles.paperCard}>
              <Text style={styles.paperName}>{paper.name}</Text>
              <Text style={styles.paperMeta}>
                {paper.questions} Q · {paper.marks} marks · {paper.minutes} min
              </Text>
              <Text style={styles.paperNote}>{paper.note}</Text>
            </View>
          ))}
        </>
      )}

      {/* Score simulator (or CBAT qualification card) */}
      {pattern.id === 'rrb_cbat' ? (
        <>
          <Text style={styles.sectionHeading}>Station Master CBAT Qualification</Text>
          <View style={styles.simCard}>
            <Text style={styles.simSubtitle}>
              Must score T-Score ≥ 42 in EVERY ONE of the 5 test batteries. No negative marking; CBAT carries 30% weightage in Station Master final merit (70% CBT-2 + 30% CBAT).
            </Text>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.sectionHeading}>
            {isRrbSim ? 'RRB NTPC Score Simulator' : 'Tier-I Score Simulator'}
          </Text>
          <View style={styles.simCard}>
            <Text style={styles.simSubtitle}>
              Set a target out of {simMaxMarks} and see how many questions you must attempt at a given
              accuracy (+{simCorrect} correct · {formatMarkValue(simWrong)} wrong).
            </Text>

            <View style={styles.stepperRow}>
              <Text style={styles.stepperLabel}>Target score</Text>
              <View style={styles.stepper}>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => stepTarget(-5)}
                  disabled={simTarget <= 0}
                  activeOpacity={0.7}
                >
                  <Ionicons name="remove" size={18} color={simTarget <= 0 ? theme.textMuted : theme.primaryText} />
                </TouchableOpacity>
                <Text style={styles.stepValue}>{simTarget}</Text>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => stepTarget(5)}
                  disabled={simTarget >= simMaxMarks}
                  activeOpacity={0.7}
                >
                  <Ionicons name="add" size={18} color={simTarget >= simMaxMarks ? theme.textMuted : theme.primaryText} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.stepperRow}>
              <Text style={styles.stepperLabel}>Your accuracy</Text>
              <View style={styles.stepper}>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => stepAccuracy(-5)}
                  disabled={accuracy <= 25}
                  activeOpacity={0.7}
                >
                  <Ionicons name="remove" size={18} color={accuracy <= 25 ? theme.textMuted : theme.primaryText} />
                </TouchableOpacity>
                <Text style={styles.stepValue}>{accuracy}%</Text>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => stepAccuracy(5)}
              disabled={accuracy >= 100}
              activeOpacity={0.7}
            >
              <Ionicons name="add" size={18} color={accuracy >= 100 ? theme.textMuted : theme.primaryText} />
            </TouchableOpacity>
          </View>
        </View>

        {plan ? (
          <View style={styles.planBox}>
            {plan.feasible && plan.requiredAttempts > 0 ? (
              <View style={styles.planNumbers}>
                <View style={styles.planStat}>
                  <Text style={styles.planValue}>{plan.requiredAttempts}</Text>
                  <Text style={styles.planLabel}>attempts needed</Text>
                </View>
                <View style={styles.planStat}>
                  <Text style={styles.planValue}>{plan.requiredCorrect}</Text>
                  <Text style={styles.planLabel}>correct</Text>
                </View>
                <View style={styles.planStat}>
                  <Text style={styles.planValue}>{plan.requiredWrong}</Text>
                  <Text style={styles.planLabel}>wrong allowed</Text>
                </View>
              </View>
            ) : null}
            <Text style={[styles.planMessage, !plan.feasible && styles.planWarn]}>
              {plan.message}
            </Text>
            {plan.requiredAttempts > 0 && (
              <Text style={styles.planMeta}>
                Net {plan.marksPerQuestion >= 0 ? '+' : ''}
                {plan.marksPerQuestion} marks per attempted question · max{' '}
                {plan.maxScoreAtAccuracy} marks at {plan.accuracyPct}% accuracy
              </Text>
            )}
          </View>
        ) : (
          <View style={styles.planBox}>
            <Text style={[styles.planMessage, styles.planWarn]}>
              At {accuracy}% accuracy, every attempt costs marks on average. Raise accuracy above{' '}
              {isRrbSim ? '25%' : '20%'} to score.
            </Text>
          </View>
        )}
          </View>
        </>
      )}

      <TouchableOpacity
        style={styles.mockBtn}
        onPress={() =>
          router.push(
            pattern.id === 'rrb_cbat'
              ? '/study/cbat'
              : pattern.id === 'rrb_cbt2'
                ? '/mock/rrb-cbt2-sm-1'
                : pattern.id === 'rrb_cbt1'
                  ? '/mock/rrb-cbt1-1'
                  : '/mock/mock-full-1'
          )
        }
        activeOpacity={0.85}
      >
        <Ionicons
          name={pattern.id === 'rrb_cbat' ? 'flash-outline' : 'ribbon-outline'}
          size={20}
          color="#fff"
        />
        <View style={styles.mockBtnText}>
          <Text style={styles.mockBtnTitle}>
            {pattern.id === 'rrb_cbat'
              ? 'Open Station Master CBAT Trainer'
              : pattern.id === 'rrb_cbt2'
                ? 'Start Station Master CBT-2 Mock · 120 Q'
                : pattern.id === 'rrb_cbt1'
                  ? 'Start RRB NTPC CBT-1 Mock · 100 Q'
                  : 'Start Full Mock · 100 Q'}
          </Text>
          <Text style={styles.mockBtnSub}>
            {pattern.id === 'rrb_cbat'
              ? 'Practice all 5 timed psycho batteries (T-Score ≥ 42)'
              : pattern.id === 'rrb_cbt2'
                ? '50 GA · 35 Math · 35 Reasoning · 90 min · +1 / −0.33'
                : pattern.id === 'rrb_cbt1'
                  ? '40 GA · 30 Math · 30 Reasoning · 90 min · +1 / −0.33'
                  : '25 Reasoning · 25 GA · 25 Quant · 25 English · 60 min'}
          </Text>
        </View>
        <Ionicons name="arrow-forward" size={20} color="#fff" />
      </TouchableOpacity>

      {pattern.notes.length > 0 && (
        <View style={styles.notesCard}>
          <Text style={styles.notesTitle}>Good to know</Text>
          {pattern.notes.map(note => (
            <Text key={note} style={styles.notesText}>
              • {note}
            </Text>
          ))}
        </View>
      )}

      <Text style={styles.disclaimer}>
        {STRATEGY_META.disclaimer} · Updated {STRATEGY_META.updated}
      </Text>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 44 },
  center: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, padding: 24, backgroundColor: t.bg },
  emptyText: { fontSize: 14, color: t.textSub },
  tabs: {
    flexDirection: 'row' as const,
    backgroundColor: t.elevated,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  tab: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 9, alignItems: 'center' as const },
  tabActive: { backgroundColor: t.card },
  tabText: { fontSize: 14, fontWeight: '600' as const, color: t.textSub },
  tabTextActive: { color: t.primary, fontWeight: '700' as const },
  overviewCard: {
    backgroundColor: '#1e3a8a',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  overviewTitle: { fontSize: 17, fontWeight: '700' as const, color: '#fff', lineHeight: 23 },
  overviewTagline: { fontSize: 12, color: '#bfdbfe', marginTop: 4, lineHeight: 18 },
  statGrid: { flexDirection: 'row' as const, gap: 8, marginTop: 14 },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center' as const,
  },
  statValue: { fontSize: 20, fontWeight: '800' as const, color: '#fff' },
  statLabel: { fontSize: 11, color: '#bfdbfe', marginTop: 2 },
  markBox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    backgroundColor: '#dbeafe',
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  markText: { flex: 1, fontSize: 12, fontWeight: '600' as const, color: '#1e3a8a', lineHeight: 17 },
  qualRow: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: 6, marginTop: 10 },
  qualText: { flex: 1, fontSize: 11, color: '#bfdbfe', lineHeight: 16 },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '700' as const,
    color: t.text,
    marginTop: 8,
    marginBottom: 10,
  },
  secCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    marginBottom: 10,
    overflow: 'hidden' as const,
  },
  secHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14 },
  secIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: t.primarySoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: 12,
  },
  secTitleWrap: { flex: 1, marginRight: 8 },
  secName: { fontSize: 15, fontWeight: '700' as const, color: t.text, lineHeight: 20 },
  secSession: { fontSize: 11, color: t.primary, fontWeight: '600' as const, marginTop: 2 },
  secMeta: { fontSize: 12, color: t.textSub, marginTop: 3 },
  secBody: {
    borderTopWidth: 1,
    borderTopColor: t.borderSubtle,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 10,
  },
  secLabel: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: t.textSub,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
    marginTop: 4,
    marginBottom: 3,
  },
  secText: { fontSize: 13, color: t.textSub, lineHeight: 19 },
  secLink: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, marginTop: 10 },
  secLinkText: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  paperCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 14,
    marginBottom: 10,
  },
  paperName: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  paperMeta: { fontSize: 12, color: t.primary, fontWeight: '600' as const, marginTop: 3 },
  paperNote: { fontSize: 12, color: t.textSub, lineHeight: 18, marginTop: 4 },
  simCard: {
    backgroundColor: t.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.border,
    padding: 16,
    marginBottom: 14,
  },
  simSubtitle: { fontSize: 12, color: t.textSub, lineHeight: 18, marginBottom: 12 },
  stepperRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 10,
  },
  stepperLabel: { fontSize: 14, fontWeight: '600' as const, color: t.text },
  stepper: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: t.primarySoft,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: t.primaryBorder,
  },
  stepBtn: { paddingHorizontal: 12, paddingVertical: 8 },
  stepValue: {
    minWidth: 54,
    textAlign: 'center' as const,
    fontSize: 15,
    fontWeight: '800' as const,
    color: t.primaryText,
  },
  planBox: {
    backgroundColor: t.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: t.border,
    padding: 12,
    marginTop: 6,
  },
  planNumbers: { flexDirection: 'row' as const, gap: 8, marginBottom: 10 },
  planStat: {
    flex: 1,
    backgroundColor: t.primarySoft,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center' as const,
  },
  planValue: { fontSize: 20, fontWeight: '800' as const, color: t.primary },
  planLabel: { fontSize: 10, color: t.textSub, marginTop: 1, textAlign: 'center' as const },
  planMessage: { fontSize: 13, color: t.text, lineHeight: 19, fontWeight: '500' as const },
  planWarn: { color: t.warning },
  planMeta: { fontSize: 11, color: t.textSub, marginTop: 6, lineHeight: 16 },
  mockBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    backgroundColor: '#0f766e',
    borderRadius: 14,
    padding: 15,
    marginBottom: 16,
  },
  mockBtnText: { flex: 1 },
  mockBtnTitle: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
  mockBtnSub: { fontSize: 11, color: '#ccfbf1', marginTop: 2, lineHeight: 15 },
  notesCard: {
    backgroundColor: t.warningSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.warningBorder,
    padding: 14,
    marginBottom: 12,
  },
  notesTitle: { fontSize: 13, fontWeight: '700' as const, color: t.warning, marginBottom: 6 },
  notesText: { fontSize: 12, color: t.textSub, lineHeight: 19 },
  disclaimer: { fontSize: 11, color: t.textMuted, lineHeight: 16, textAlign: 'center' as const },
});
