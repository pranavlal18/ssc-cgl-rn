import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { CBAT_BATTERIES, summarizeCbatReadiness } from '../../lib/cbat';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { formatDateISO, formatTime } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';

type HistoryFilter = 'all' | 'ssc' | 'cbt1' | 'cbt2' | 'cbat';

function toLocalISO(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isRailwayEntry(examId: string, title: string): boolean {
  const id = examId.toLowerCase();
  const t = title.toLowerCase();
  return id.includes('rrb') || id.includes('railway') || t.includes('rrb') || t.includes('ntpc');
}

const FILTERS: { id: HistoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'ssc', label: 'SSC CGL' },
  { id: 'cbt1', label: 'RRB CBT-1' },
  { id: 'cbt2', label: 'SM CBT-2' },
  { id: 'cbat', label: 'CBAT' },
];

export default function HistoryScreen() {
  const router = useRouter();
  const examHistory = useAppStore(s => s.examHistory);
  const cbatHistory = useAppStore(s => s.cbatHistory);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const cbatSummary = useMemo(
    () => summarizeCbatReadiness(cbatHistory, examHistory),
    [cbatHistory, examHistory]
  );

  const filteredExams = useMemo(() => {
    if (filter === 'cbat') return [];
    return examHistory.filter(e => {
      const rrb = isRailwayEntry(e.examId, e.title);
      if (filter === 'all') return true;
      if (filter === 'ssc') return !rrb;
      if (filter === 'cbt1') return rrb && !e.sourceId.includes('cbt2');
      if (filter === 'cbt2') return rrb && e.sourceId.includes('cbt2');
      return true;
    });
  }, [examHistory, filter]);

  const filteredCbat = useMemo(() => {
    if (filter !== 'all' && filter !== 'cbat') return [];
    return cbatHistory;
  }, [cbatHistory, filter]);

  const stats = useMemo(() => {
    const list = filteredExams;
    if (list.length === 0) return { avgPct: 0, bestPct: 0 };
    let sum = 0;
    let best = 0;
    for (const e of list) {
      const pct = e.maxScore > 0 ? Math.max(0, Math.min(100, Math.round((e.score / e.maxScore) * 100))) : 0;
      sum += pct;
      if (pct > best) best = pct;
    }
    return { avgPct: Math.round(sum / list.length), bestPct: best };
  }, [filteredExams]);

  const trendBars = useMemo(() => {
    return filteredExams
      .slice(0, 10)
      .reverse()
      .map(e => ({
        id: e.id,
        pct: e.maxScore > 0 ? Math.max(0, Math.min(100, Math.round((e.score / e.maxScore) * 100))) : 0,
        label: e.sourceId.includes('cbt2') ? 'C2' : isRailwayEntry(e.examId, e.title) ? 'C1' : 'SC',
      }));
  }, [filteredExams]);

  const isEmpty = filteredExams.length === 0 && filteredCbat.length === 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {FILTERS.map(f => {
          const active = filter === f.id;
          return (
            <TouchableOpacity
              key={f.id}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setFilter(f.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.metricsRow}>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{filter === 'cbat' ? cbatHistory.length : filteredExams.length}</Text>
          <Text style={styles.metricLabel}>Attempts</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{filter === 'cbat' ? `${cbatSummary.passedCount}/5` : `${stats.avgPct}%`}</Text>
          <Text style={styles.metricLabel}>{filter === 'cbat' ? 'Practice ≥ 42' : 'Avg Score'}</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>
            {filter === 'cbat'
              ? cbatSummary.compositeScorePct !== null
                ? `${cbatSummary.compositeScorePct}%`
                : '—'
              : `${stats.bestPct}%`}
          </Text>
          <Text style={styles.metricLabel}>{filter === 'cbat' ? 'Illustrative composite' : 'Best Score'}</Text>
        </View>
      </View>

      {trendBars.length >= 2 && (
        <View style={styles.card}>
          <Text style={styles.cardHeading}>Score Trend (Last {trendBars.length} Exams)</Text>
          <View style={styles.chartRow}>
            {trendBars.map(bar => (
              <View key={bar.id} style={styles.barCol}>
                <Text style={styles.barPct}>{bar.pct}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${Math.max(8, bar.pct)}%`,
                        backgroundColor:
                          bar.pct >= 70 ? theme.success : bar.pct >= 45 ? theme.warning : theme.danger,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.barTag}>{bar.label}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {filteredCbat.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>CBAT Battery Runs - practice T-scores ({filteredCbat.length})</Text>
          {filteredCbat.map(entry => {
            const meta = CBAT_BATTERIES.find(b => b.id === entry.batteryId);
            const dateStr = toLocalISO(entry.at);
            return (
              <View key={entry.id} style={styles.entryCard}>
                <View style={styles.entryTop}>
                  <View style={styles.entryTitleWrap}>
                    <Text style={styles.entryTitle}>{meta?.shortTitle ?? entry.title}</Text>
                    <Text style={styles.entryDate}>{formatDateISO(dateStr)}</Text>
                  </View>
                  <View style={[styles.badge, entry.passed ? styles.badgePass : styles.badgeFail]}>
                    <Text style={[styles.badgeText, entry.passed ? styles.badgeTextPass : styles.badgeTextFail]}>
                      T {entry.estimatedTScore} {entry.passed ? 'ABOVE' : 'BELOW'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.entryMeta}>
                  {entry.correct}/{entry.total} correct ({entry.accuracy}%) · {(entry.avgTimeMs / 1000).toFixed(1)}s/item
                </Text>
              </View>
            );
          })}
        </>
      )}

      {filteredExams.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Mock & PYQ Attempts ({filteredExams.length})</Text>
          {filteredExams.map(entry => {
            const pct =
              entry.maxScore > 0 ? Math.max(0, Math.min(100, Math.round((entry.score / entry.maxScore) * 100))) : 0;
            const dateStr = toLocalISO(entry.at);
            return (
              <View key={entry.id} style={styles.entryCard}>
                <View style={styles.entryTop}>
                  <View style={styles.entryTitleWrap}>
                    <Text style={styles.entryTitle}>{entry.title}</Text>
                    <Text style={styles.entryDate}>
                      {formatDateISO(dateStr)} · {formatTime(entry.timeSpent)} · {entry.source.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.scoreBig}>
                    {entry.score}/{entry.maxScore}
                  </Text>
                </View>
                <Text style={styles.entryMeta}>
                  {pct}% · {entry.correct}✓ {entry.wrong}✗ {entry.unattempted} blank
                </Text>
                {entry.sections.length > 0 && (
                  <View style={styles.secTags}>
                    {entry.sections.map(s => (
                      <Text key={s.id} style={styles.secTag}>
                        {s.id.toUpperCase()}: {s.score}/{s.maxScore}
                      </Text>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </>
      )}

      {isEmpty && (
        <View style={styles.emptyBox}>
          <Ionicons name="stats-chart-outline" size={48} color={theme.textMuted} />
          <Text style={styles.emptyTitle}>No attempts recorded yet</Text>
          <Text style={styles.emptySub}>
            Complete a Mock Test, PYQ paper, or CBAT battery to track your score trend here.
          </Text>
          <TouchableOpacity
            style={styles.ctaBtn}
            onPress={() => router.push('/(tabs)/mock')}
            activeOpacity={0.85}
          >
            <Text style={styles.ctaBtnText}>Take a Mock Test</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  filters: { gap: 8, paddingBottom: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: t.card, borderWidth: 1, borderColor: t.border },
  chipActive: { backgroundColor: t.primary, borderColor: t.primary },
  chipText: { fontSize: 13, fontWeight: '600' as const, color: t.textSub },
  chipTextActive: { color: '#fff' },
  metricsRow: { flexDirection: 'row' as const, gap: 8, marginBottom: 14 },
  metricCard: { flex: 1, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, paddingVertical: 12, alignItems: 'center' as const },
  metricValue: { fontSize: 19, fontWeight: '800' as const, color: t.text },
  metricLabel: { fontSize: 11, color: t.textSub, marginTop: 2 },
  card: { backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 14, marginBottom: 16 },
  cardHeading: { fontSize: 13, fontWeight: '700' as const, color: t.textSub, marginBottom: 12 },
  chartRow: { flexDirection: 'row' as const, alignItems: 'flex-end' as const, justifyContent: 'space-around' as const, height: 110, gap: 6 },
  barCol: { flex: 1, alignItems: 'center' as const, height: '100%' as const, justifyContent: 'flex-end' as const },
  barPct: { fontSize: 10, fontWeight: '700' as const, color: t.textSub, marginBottom: 4 },
  barTrack: { width: '75%' as const, flex: 1, maxWidth: 26, backgroundColor: t.elevated, borderRadius: 6, justifyContent: 'flex-end' as const, overflow: 'hidden' as const },
  barFill: { width: '100%' as const, borderRadius: 6 },
  barTag: { fontSize: 10, fontWeight: '600' as const, color: t.textMuted, marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text, marginTop: 4, marginBottom: 10 },
  entryCard: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 14, marginBottom: 10 },
  entryTop: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'flex-start' as const, gap: 10 },
  entryTitleWrap: { flex: 1 },
  entryTitle: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  entryDate: { fontSize: 11, color: t.textMuted, marginTop: 2 },
  scoreBig: { fontSize: 16, fontWeight: '800' as const, color: t.primary },
  entryMeta: { fontSize: 12, color: t.textSub, marginTop: 6 },
  secTags: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 6, marginTop: 8 },
  secTag: { fontSize: 10, fontWeight: '600' as const, color: t.textSub, backgroundColor: t.elevated, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' as const },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgePass: { backgroundColor: t.successSoft },
  badgeFail: { backgroundColor: t.warningSoft },
  badgeText: { fontSize: 11, fontWeight: '700' as const },
  badgeTextPass: { color: t.success },
  badgeTextFail: { color: t.warning },
  emptyBox: { alignItems: 'center' as const, padding: 36, marginTop: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700' as const, color: t.text, marginTop: 12 },
  emptySub: { fontSize: 13, color: t.textSub, textAlign: 'center' as const, marginTop: 4, lineHeight: 19 },
  ctaBtn: { marginTop: 16, backgroundColor: t.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 10 },
  ctaBtnText: { fontSize: 14, fontWeight: '700' as const, color: '#fff' },
});
