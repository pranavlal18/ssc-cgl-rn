import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '../../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { formatNumber, formatTime, param } from '../../../lib/utils';

const MODE_LABELS: Record<string, string> = {
  practice: 'Practice Set',
  daily: 'Daily Quiz',
  marathon: 'Marathon',
  retest: 'Mistake Retest',
  bookmarks: 'Bookmarks Practice',
  smart: 'Smart Drill',
};

function accuracyColor(acc: number): string {
  if (acc >= 80) return '#059669';
  if (acc >= 50) return '#d97706';
  return '#ef4444';
}

export default function QuizResultScreen() {
  const params = useLocalSearchParams<Record<string, string | string[] | undefined>>();
  const router = useRouter();
  const totalPoints = useAppStore(s => s.points);
  const streak = useAppStore(s => s.streak);
  const removeMistakes = useAppStore(s => s.removeMistakes);
  const [retestChoice, setRetestChoice] = useState<'kept' | 'removed' | null>(null);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const mode = param(params.mode) || 'practice';
  const points = Number(param(params.points)) || 0;
  const accuracy = Number(param(params.accuracy)) || 0;
  const correct = Number(param(params.correct)) || 0;
  const wrong = Number(param(params.wrong)) || 0;
  const skipped = Number(param(params.skipped)) || 0;
  const total = Number(param(params.total)) || 0;
  const maxStreak = Number(param(params.maxStreak)) || 0;
  const timeSpent = Number(param(params.timeSpent)) || 0;
  const alreadyCompleted = param(params.alreadyCompleted) === '1';

  const breakdown = useMemo(() => {
    const raw = param(params.breakdown);
    let items: { label: string; amount: number }[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          items = parsed.filter(
            (x: any) => x && typeof x.label === 'string' && typeof x.amount === 'number'
          );
        }
      } catch {
        items = [];
      }
    }
    const order: string[] = [];
    const map = new Map<string, { label: string; amount: number; count: number }>();
    for (const item of items) {
      let g = map.get(item.label);
      if (!g) {
        g = { label: item.label, amount: 0, count: 0 };
        map.set(item.label, g);
        order.push(item.label);
      }
      g.amount += item.amount;
      g.count += 1;
    }
    return order.map(k => map.get(k)!);
  }, [params.breakdown]);

  const correctQids = useMemo(() => {
    const raw = param(params.correctQids);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter(
            (x): x is string =>
              typeof x === 'string' && (/^bq_\d{6}$/.test(x) || x.split('|').length === 3)
          )
        : [];
    } catch {
      return [];
    }
  }, [params.correctQids]);

  const accent = accuracyColor(accuracy);
  const title =
    accuracy >= 80 ? 'Well Done!' : accuracy >= 60 ? 'Good Job!' : 'Keep Practicing!';
  const modeLabel = MODE_LABELS[mode] ?? 'Quiz';

  const goBackOrHome = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/home');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Ionicons
          name={accuracy >= 80 ? 'trophy' : accuracy >= 60 ? 'thumbs-up' : 'refresh-circle'}
          size={64}
          color={accent}
        />
        <Text style={styles.modeLabel}>{modeLabel} complete</Text>
        <Text style={styles.resultTitle}>{title}</Text>
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { color: accent }]}>{accuracy}%</Text>
          <Text style={styles.statLabel}>Accuracy</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { color: points >= 0 ? theme.success : theme.danger }]}>
            {points > 0 ? '+' : ''}{points}
          </Text>
          <Text style={styles.statLabel}>Points Earned</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{formatNumber(totalPoints)}</Text>
          <Text style={styles.statLabel}>Total Points</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>🔥 {streak}</Text>
          <Text style={styles.statLabel}>Daily Streak</Text>
        </View>
      </View>

      <View style={styles.breakdownCard}>
        <Text style={styles.breakdownTitle}>Answer Summary</Text>
        <Row icon="checkmark-circle" color={theme.success} label="Correct" value={String(correct)} />
        <Row icon="close-circle" color={theme.danger} label="Wrong" value={String(wrong)} />
        <Row icon="remove-circle" color={theme.textSub} label="Skipped" value={String(skipped)} />
        <Row icon="list" color={theme.primary} label="Total Questions" value={String(total)} />
        <Row icon="flame" color={theme.warning} label="Best Streak" value={`${maxStreak}`} />
        <Row icon="time" color={theme.purple} label="Time Taken" value={formatTime(timeSpent)} last />
      </View>

      {mode === 'retest' && retestChoice === null && correctQids.length > 0 && (
        <View style={styles.retestCard}>
          <View style={styles.retestHeader}>
            <Ionicons name="school-outline" size={20} color={theme.primary} />
            <Text style={styles.retestTitle}>
              You corrected {correctQids.length} of {total}
            </Text>
          </View>
          <Text style={styles.retestText}>
            Remove {correctQids.length === 1 ? 'this question' : `these ${correctQids.length} questions`} from
            your mistakes? {correctQids.length === 1 ? 'It' : 'They'} will come back automatically if you get
            {correctQids.length === 1 ? ' it' : ' them'} wrong again.
          </Text>
          <View style={styles.retestActions}>
            <TouchableOpacity
              style={[styles.retestChoiceBtn, styles.retestKeepBtn]}
              onPress={() => setRetestChoice('kept')}
              activeOpacity={0.8}
            >
              <Text style={styles.retestKeepText}>Keep</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.retestChoiceBtn, styles.retestRemoveBtn]}
              onPress={() => {
                removeMistakes(correctQids);
                setRetestChoice('removed');
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="trash-outline" size={16} color="#fff" />
              <Text style={styles.retestRemoveText}>Remove from Mistakes</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {mode === 'retest' && retestChoice === 'removed' && (
        <View style={[styles.noticeBox, styles.noticeSuccess]}>
          <Ionicons name="checkmark-circle" size={18} color={theme.success} />
          <Text style={[styles.noticeText, styles.noticeSuccessText]}>
            Removed {correctQids.length} corrected {correctQids.length === 1 ? 'question' : 'questions'} from
            your mistakes.
          </Text>
        </View>
      )}

      {mode === 'retest' && retestChoice === 'kept' && (
        <View style={styles.noticeBox}>
          <Ionicons name="information-circle" size={18} color={theme.warning} />
          <Text style={styles.noticeText}>Kept in your mistakes for another retest.</Text>
        </View>
      )}

      {alreadyCompleted ? (
        <View style={styles.noticeBox}>
          <Ionicons name="information-circle" size={18} color={theme.warning} />
          <Text style={styles.noticeText}>
            You already completed this set, so no points were awarded this time. Practice still counts — keep revising!
          </Text>
        </View>
      ) : (
        <View style={styles.pointsCard}>
          <Text style={styles.breakdownTitle}>Point Breakdown</Text>
          {breakdown.map(item => (
            <View key={item.label} style={styles.pointRow}>
              <Text style={styles.pointLabel}>
                {item.label}
                {item.count > 1 ? ` ×${item.count}` : ''}
              </Text>
              <Text style={[styles.pointValue, { color: item.amount >= 0 ? theme.success : theme.danger }]}>
                {item.amount > 0 ? '+' : ''}{item.amount}
              </Text>
            </View>
          ))}
          <View style={styles.pointTotalRow}>
            <Text style={styles.pointTotalLabel}>Total earned</Text>
            <Text style={styles.pointTotalValue}>{points > 0 ? '+' : ''}{points}</Text>
          </View>
        </View>
      )}

      <TouchableOpacity style={styles.primaryBtn} onPress={goBackOrHome} activeOpacity={0.85}>
        <Text style={styles.primaryBtnText}>Done</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.replace('/(tabs)/home')}>
        <Ionicons name="home-outline" size={18} color={theme.text} />
        <Text style={styles.secondaryBtnText}>Go to Home</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function Row({
  icon,
  color,
  label,
  value,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  value: string;
  last?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <View style={styles.rowLeft}>
        <Ionicons name={icon} size={18} color={color} />
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  header: { alignItems: 'center' as const, marginTop: 8, marginBottom: 20 },
  modeLabel: { fontSize: 13, fontWeight: '700' as const, color: t.primary, marginTop: 10, textTransform: 'uppercase' as const, letterSpacing: 0.5 },
  resultTitle: { fontSize: 26, fontWeight: '700' as const, color: t.text, marginTop: 4 },
  statsGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, justifyContent: 'space-between' as const, gap: 10, marginBottom: 16 },
  statCard: { width: '48%' as const, flexGrow: 1, backgroundColor: t.card, borderRadius: 14, padding: 16, alignItems: 'center' as const, borderWidth: 1, borderColor: t.border },
  statValue: { fontSize: 24, fontWeight: '700' as const, color: t.text },
  statLabel: { fontSize: 12, color: t.textSub, marginTop: 4 },
  breakdownCard: { backgroundColor: t.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: t.border, marginBottom: 14 },
  breakdownTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text, marginBottom: 8 },
  row: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: t.borderSubtle },
  rowLast: { borderBottomWidth: 0 },
  rowLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  rowLabel: { fontSize: 14, color: t.textSub },
  rowValue: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  noticeBox: { flexDirection: 'row' as const, gap: 8, backgroundColor: t.warningSoft, borderRadius: 12, borderWidth: 1, borderColor: t.warningBorder, padding: 12, marginBottom: 14 },
  noticeText: { flex: 1, fontSize: 13, color: t.warning, lineHeight: 19 },
  noticeSuccess: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  noticeSuccessText: { color: t.success },
  retestCard: { backgroundColor: t.primarySoft, borderRadius: 14, borderWidth: 1, borderColor: t.primaryBorder, padding: 16, marginBottom: 14 },
  retestHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, marginBottom: 6 },
  retestTitle: { fontSize: 15, fontWeight: '700' as const, color: t.primaryText, flex: 1 },
  retestText: { fontSize: 13, color: t.primaryText, lineHeight: 19, marginBottom: 12 },
  retestActions: { flexDirection: 'row' as const, gap: 10 },
  retestChoiceBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, paddingVertical: 11, borderRadius: 10 },
  retestKeepBtn: { backgroundColor: t.card, borderWidth: 1, borderColor: t.primaryBorder },
  retestKeepText: { fontSize: 14, fontWeight: '700' as const, color: t.primaryText },
  retestRemoveBtn: { backgroundColor: t.danger },
  retestRemoveText: { fontSize: 14, fontWeight: '700' as const, color: '#fff' },
  pointsCard: { backgroundColor: t.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: t.border, marginBottom: 16 },
  pointRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingVertical: 7 },
  pointLabel: { fontSize: 13, color: t.textSub, flex: 1, marginRight: 8 },
  pointValue: { fontSize: 14, fontWeight: '700' as const },
  pointTotalRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: t.border },
  pointTotalLabel: { fontSize: 15, fontWeight: '700' as const, color: t.text },
  pointTotalValue: { fontSize: 18, fontWeight: '800' as const, color: t.success },
  pointNote: { fontSize: 11, color: t.textMuted, marginTop: 8, lineHeight: 16 },
  primaryBtn: { backgroundColor: t.primary, paddingVertical: 15, borderRadius: 12, alignItems: 'center' as const, marginBottom: 10 },
  primaryBtnText: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
  secondaryBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.elevated, paddingVertical: 14, borderRadius: 12 },
  secondaryBtnText: { fontSize: 15, fontWeight: '600' as const, color: t.text },
});
