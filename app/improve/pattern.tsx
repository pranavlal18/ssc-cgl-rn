import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { PATTERNS, STRATEGY_META } from '../../lib/strategy';
import { simulateScore } from '../../lib/stats';
import { useAppStore } from '../../store/useAppStore';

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

  const [patternId, setPatternId] = useState<string>('tier1');
  const [expanded, setExpanded] = useState<string | null>(PATTERNS[0]?.sections[0]?.id ?? null);
  const [accuracy, setAccuracy] = useState<number>(70);

  const pattern = useMemo(
    () => PATTERNS.find(p => p.id === patternId) ?? PATTERNS[0],
    [patternId]
  );

  const target = examProfile.targetScore;
  const plan = useMemo(() => simulateScore(target, accuracy, 100), [target, accuracy]);

  const stepTarget = (delta: number) => {
    setExamProfile({ targetScore: Math.max(0, Math.min(200, target + delta)) });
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
        <View style={styles.tabs}>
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
        </View>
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
                <Ionicons name={icon} size={20} color="#2563eb" />
              </View>
              <View style={styles.secTitleWrap}>
                <Text style={styles.secName}>{sec.name}</Text>
                {sec.session ? <Text style={styles.secSession}>{sec.session}</Text> : null}
                <Text style={styles.secMeta}>
                  {sec.questions} Q · {sec.marks} marks · {sec.minutes} min
                </Text>
              </View>
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color="#9ca3af" />
            </TouchableOpacity>
            {open && (
              <View style={styles.secBody}>
                <Text style={styles.secLabel}>{"What's asked"}</Text>
                <Text style={styles.secText}>{sec.focus}</Text>
                <Text style={styles.secLabel}>Strategy</Text>
                <Text style={styles.secText}>{sec.strategy}</Text>
                {sec.id === 'reasoning' && pattern.id === 'tier1' && (
                  <TouchableOpacity
                    style={styles.secLink}
                    onPress={() => router.push('/study/aptitude/reasoning' as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secLinkText}>Practice Reasoning</Text>
                    <Ionicons name="arrow-forward" size={14} color="#2563eb" />
                  </TouchableOpacity>
                )}
                {sec.id === 'quant' && pattern.id === 'tier1' && (
                  <TouchableOpacity
                    style={styles.secLink}
                    onPress={() => router.push('/study/aptitude/quant' as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secLinkText}>Practice Quantitative Aptitude</Text>
                    <Ionicons name="arrow-forward" size={14} color="#2563eb" />
                  </TouchableOpacity>
                )}
                {sec.id === 'english' && pattern.id === 'tier1' && (
                  <TouchableOpacity
                    style={styles.secLink}
                    onPress={() => router.push('/topics/english' as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secLinkText}>English question bank</Text>
                    <Ionicons name="arrow-forward" size={14} color="#2563eb" />
                  </TouchableOpacity>
                )}
                {sec.id === 'ga' && pattern.id === 'tier1' && (
                  <TouchableOpacity
                    style={styles.secLink}
                    onPress={() => router.push('/(tabs)/topics')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secLinkText}>GK topics</Text>
                    <Ionicons name="arrow-forward" size={14} color="#2563eb" />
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

      {/* Score simulator */}
      <Text style={styles.sectionHeading}>Tier-I Score Simulator</Text>
      <View style={styles.simCard}>
        <Text style={styles.simSubtitle}>
          Set a target out of 200 and see how many questions you must attempt at a given
          accuracy (+2 correct · −0.5 wrong).
        </Text>

        <View style={styles.stepperRow}>
          <Text style={styles.stepperLabel}>Target score</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepTarget(-5)}
              disabled={target <= 0}
              activeOpacity={0.7}
            >
              <Ionicons name="remove" size={18} color={target <= 0 ? '#9ca3af' : '#1d4ed8'} />
            </TouchableOpacity>
            <Text style={styles.stepValue}>{target}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepTarget(5)}
              disabled={target >= 200}
              activeOpacity={0.7}
            >
              <Ionicons name="add" size={18} color={target >= 200 ? '#9ca3af' : '#1d4ed8'} />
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
              <Ionicons name="remove" size={18} color={accuracy <= 25 ? '#9ca3af' : '#1d4ed8'} />
            </TouchableOpacity>
            <Text style={styles.stepValue}>{accuracy}%</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepAccuracy(5)}
              disabled={accuracy >= 100}
              activeOpacity={0.7}
            >
              <Ionicons name="add" size={18} color={accuracy >= 100 ? '#9ca3af' : '#1d4ed8'} />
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
              At {accuracy}% accuracy, every attempt costs marks on average. Raise accuracy above
              20% to score.
            </Text>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={styles.mockBtn}
        onPress={() => router.push('/mock/mock-full-1')}
        activeOpacity={0.85}
      >
        <Ionicons name="ribbon-outline" size={20} color="#fff" />
        <View style={styles.mockBtnText}>
          <Text style={styles.mockBtnTitle}>Start Full Mock · 100 Q</Text>
          <Text style={styles.mockBtnSub}>25 Reasoning · 25 GA · 25 Quant · 25 English · 60 min</Text>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 44 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { fontSize: 14, color: '#6b7280' },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#e5e7eb',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: '#fff' },
  tabText: { fontSize: 14, fontWeight: '600', color: '#6b7280' },
  tabTextActive: { color: '#1d4ed8', fontWeight: '700' },
  overviewCard: {
    backgroundColor: '#1e3a8a',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  overviewTitle: { fontSize: 17, fontWeight: '700', color: '#fff', lineHeight: 23 },
  overviewTagline: { fontSize: 12, color: '#bfdbfe', marginTop: 4, lineHeight: 18 },
  statGrid: { flexDirection: 'row', gap: 8, marginTop: 14 },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statValue: { fontSize: 20, fontWeight: '800', color: '#fff' },
  statLabel: { fontSize: 11, color: '#bfdbfe', marginTop: 2 },
  markBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#dbeafe',
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  markText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#1e3a8a', lineHeight: 17 },
  qualRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 10 },
  qualText: { flex: 1, fontSize: 11, color: '#bfdbfe', lineHeight: 16 },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    marginTop: 8,
    marginBottom: 10,
  },
  secCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 10,
    overflow: 'hidden',
  },
  secHeader: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  secIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  secTitleWrap: { flex: 1, marginRight: 8 },
  secName: { fontSize: 15, fontWeight: '700', color: '#111827', lineHeight: 20 },
  secSession: { fontSize: 11, color: '#2563eb', fontWeight: '600', marginTop: 2 },
  secMeta: { fontSize: 12, color: '#6b7280', marginTop: 3 },
  secBody: {
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 10,
  },
  secLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 4,
    marginBottom: 3,
  },
  secText: { fontSize: 13, color: '#374151', lineHeight: 19 },
  secLink: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 },
  secLinkText: { fontSize: 13, fontWeight: '700', color: '#2563eb' },
  paperCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 14,
    marginBottom: 10,
  },
  paperName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  paperMeta: { fontSize: 12, color: '#2563eb', fontWeight: '600', marginTop: 3 },
  paperNote: { fontSize: 12, color: '#6b7280', lineHeight: 18, marginTop: 4 },
  simCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 16,
    marginBottom: 14,
  },
  simSubtitle: { fontSize: 12, color: '#6b7280', lineHeight: 18, marginBottom: 12 },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  stepperLabel: { fontSize: 14, fontWeight: '600', color: '#374151' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  stepBtn: { paddingHorizontal: 12, paddingVertical: 8 },
  stepValue: {
    minWidth: 54,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: '#1e3a8a',
  },
  planBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 12,
    marginTop: 6,
  },
  planNumbers: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  planStat: {
    flex: 1,
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  planValue: { fontSize: 20, fontWeight: '800', color: '#1d4ed8' },
  planLabel: { fontSize: 10, color: '#6b7280', marginTop: 1, textAlign: 'center' },
  planMessage: { fontSize: 13, color: '#374151', lineHeight: 19, fontWeight: '500' },
  planWarn: { color: '#b45309' },
  planMeta: { fontSize: 11, color: '#6b7280', marginTop: 6, lineHeight: 16 },
  mockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0f766e',
    borderRadius: 14,
    padding: 15,
    marginBottom: 16,
  },
  mockBtnText: { flex: 1 },
  mockBtnTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  mockBtnSub: { fontSize: 11, color: '#ccfbf1', marginTop: 2, lineHeight: 15 },
  notesCard: {
    backgroundColor: '#fffbeb',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#fde68a',
    padding: 14,
    marginBottom: 12,
  },
  notesTitle: { fontSize: 13, fontWeight: '700', color: '#92400e', marginBottom: 6 },
  notesText: { fontSize: 12, color: '#78350f', lineHeight: 19 },
  disclaimer: { fontSize: 11, color: '#9ca3af', lineHeight: 16, textAlign: 'center' },
});
