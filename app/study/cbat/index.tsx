import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { CBAT_BATTERIES, CbatDrillMode, summarizeCbatReadiness } from '../../../lib/cbat';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { useAppStore } from '../../../store/useAppStore';

type IconName = keyof typeof Ionicons.glyphMap;

export default function CbatHubScreen() {
  const router = useRouter();
  const cbatHistory = useAppStore(s => s.cbatHistory);
  const examHistory = useAppStore(s => s.examHistory);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const [mode, setMode] = useState<CbatDrillMode>('sprint');

  const summary = useMemo(
    () => summarizeCbatReadiness(cbatHistory, examHistory),
    [cbatHistory, examHistory]
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Ionicons name="train" size={24} color="#fff" />
          </View>
          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>Station Master CBAT (Psycho)</Text>
            <Text style={styles.heroSub}>
              Official criterion: T-score ≥ 42 in every battery, scored by RDSO. Practice estimates
              here are illustrative only and cannot establish qualification · CBAT carries 30% weight
              in Level-6 merit.
            </Text>
          </View>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>
              {summary.passedCount} / {summary.totalBatteries}
            </Text>
            <Text style={styles.metricLabel}>Practice batteries ≥ 42</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>
              {summary.cbt2BestPct !== null ? `${summary.cbt2BestPct}%` : '—'}
            </Text>
            <Text style={styles.metricLabel}>Best CBT-2 (70%)</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>
              {summary.compositeScorePct !== null ? `${summary.compositeScorePct}%` : '—'}
            </Text>
            <Text style={styles.metricLabel}>Illustrative composite</Text>
          </View>
        </View>
      </View>

      <View style={styles.ruleBox}>
        <Ionicons name="information-circle" size={16} color={theme.primaryText} />
        <Text style={styles.ruleText}>
          Practice scores are illustrative only - not official RDSO T-scores or qualification
          results. CBAT has no negative marking. Official T-scores use the test cohort’s mean and
          standard deviation; failing even one battery disqualifies for Station Master.
        </Text>
      </View>

      <View style={styles.modeRow}>
        {(
          [
            { id: 'sprint', label: 'Short Drill (10–15 Q)' },
            { id: 'full', label: 'Real Exam Length (25–40 Q)' },
          ] as { id: CbatDrillMode; label: string }[]
        ).map(opt => {
          const active = mode === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              style={[styles.modeBtn, active && styles.modeBtnActive]}
              onPress={() => setMode(opt.id)}
            >
              <Text style={[styles.modeBtnText, active && styles.modeBtnTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.sectionTitle}>5 Practice Batteries</Text>
      <Text style={styles.practiceNote}>
        Badges show illustrative practice T-scores, not official RDSO results. Item counts and
        timers are the app’s practice format.
      </Text>
      <View style={styles.list}>
        {CBAT_BATTERIES.map(b => {
          const latest = summary.latestByBattery[b.id];
          const itemCount = mode === 'full' ? b.fullQuestionCount : b.questionCount;
          const timeSec = mode === 'full' ? b.fullTimeLimitSec : b.timeLimitSec;
          const timeLabel =
            timeSec >= 60 && timeSec % 60 === 0
              ? `${timeSec / 60} min`
              : `${Math.round(timeSec)}s`;
          return (
            <TouchableOpacity
              key={b.id}
              style={styles.card}
              onPress={() =>
                router.push({ pathname: '/study/cbat/play', params: { batteryId: b.id, mode } })
              }
              activeOpacity={0.8}
            >
              <View style={[styles.iconWrap, { backgroundColor: `${b.color}18` }]}>
                <Ionicons name={b.icon as IconName} size={24} color={b.color} />
              </View>
              <View style={styles.cardBody}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardTitle}>{b.title}</Text>
                  {latest ? (
                    <View
                      style={[
                        styles.scoreBadge,
                        latest.passed ? styles.scoreBadgePass : styles.scoreBadgeFail,
                      ]}
                    >
                      <Text
                        style={[
                          styles.scoreBadgeText,
                          latest.passed ? styles.scoreTextPass : styles.scoreTextFail,
                        ]}
                      >
                        T {latest.estimatedTScore} {latest.passed ? '✓' : ''}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.cardSub}>{b.subtitle}</Text>
                <Text style={styles.cardMeta}>
                  {itemCount} items · {timeLabel} timer
                  {latest ? ` · Last: ${latest.accuracy}% (${(latest.avgTimeMs / 1000).toFixed(1)}s/Q)` : ''}
                </Text>
              </View>
              <Ionicons name="play-circle" size={28} color={b.color} />
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  heroCard: { backgroundColor: '#0369a1', borderRadius: 16, padding: 16, marginBottom: 12 },
  heroTop: { flexDirection: 'row' as const, alignItems: 'center' as const, marginBottom: 14 },
  heroBadge: { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  heroText: { flex: 1 },
  heroTitle: { fontSize: 18, fontWeight: '700' as const, color: '#fff' },
  heroSub: { fontSize: 12, color: 'rgba(255,255,255,0.9)', marginTop: 3, lineHeight: 17 },
  metricsRow: { flexDirection: 'row' as const, gap: 8 },
  metricBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 10, paddingVertical: 10, alignItems: 'center' as const },
  metricValue: { fontSize: 18, fontWeight: '800' as const, color: '#fff' },
  metricLabel: { fontSize: 11, color: '#e0f2fe', marginTop: 2 },
  ruleBox: { flexDirection: 'row' as const, gap: 8, backgroundColor: t.primarySoft, borderRadius: 10, borderWidth: 1, borderColor: t.primaryBorder, padding: 10, marginBottom: 18, alignItems: 'flex-start' as const },
  ruleText: { flex: 1, fontSize: 12, color: t.primaryText, lineHeight: 17 },
  modeRow: { flexDirection: 'row' as const, gap: 8, marginBottom: 16 },
  modeBtn: { flex: 1, alignItems: 'center' as const, paddingVertical: 9, borderRadius: 10, backgroundColor: t.card, borderWidth: 1, borderColor: t.border },
  modeBtnActive: { backgroundColor: '#0369a1', borderColor: '#0369a1' },
  modeBtnText: { fontSize: 12, fontWeight: '700' as const, color: t.textSub },
  modeBtnTextActive: { color: '#fff' },
  sectionTitle: { fontSize: 17, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  practiceNote: { fontSize: 11, color: t.textSub, lineHeight: 16, marginTop: -4, marginBottom: 10 },
  list: { gap: 10 },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 14 },
  iconWrap: { width: 46, height: 46, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  cardBody: { flex: 1, marginRight: 8 },
  cardTitleRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 6 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700' as const, color: t.text },
  scoreBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  scoreBadgePass: { backgroundColor: t.successSoft },
  scoreBadgeFail: { backgroundColor: t.warningSoft },
  scoreBadgeText: { fontSize: 11, fontWeight: '700' as const },
  scoreTextPass: { color: t.success },
  scoreTextFail: { color: t.warning },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 3, lineHeight: 17 },
  cardMeta: { fontSize: 11, color: t.textMuted, marginTop: 5, fontWeight: '600' as const },
});
