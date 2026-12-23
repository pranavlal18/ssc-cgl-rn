import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const insets = useSafeAreaInsets();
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: Math.max(24, insets.bottom + 16) }]}
    >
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
          <View style={styles.retestIcon}>
            <Ionicons name="school-outline" size={18} color={theme.primary} />
          </View>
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
            accessibilityLabel="Keep this question in mistakes"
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
            accessibilityLabel="Remove this question from mistakes"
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
            You already earned points for this quiz, so no points were awarded this time. Practice still counts — keep revising!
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
        <View style={styles.rowIcon}>
          <Ionicons name={icon} size={18} color={color} />
        </View>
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

  // 2x2 headline stats
  statsGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, justifyContent: 'space-between' as const, gap: 12, marginBottom: 20 },
  statCard: { width: '47%' as const, flexGrow: 1, minHeight: 86, justifyContent: 'center' as const, backgroundColor: t.card, borderRadius: 16, padding: 14, alignItems: 'center' as const, borderWidth: 1, borderColor: t.border },
  statValue: { fontSize: 24, fontWeight: '700' as const, color: t.text },
  statLabel: { fontSize: 12, color: t.textSub, marginTop: 4, textAlign: 'center' as const },

  // Answer summary rows
  breakdownCard: { backgroundColor: t.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: t.border, marginBottom: 20 },
  breakdownTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text, marginBottom: 4 },
  row: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, minHeight: 42, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: t.borderSubtle },
  rowLast: { borderBottomWidth: 0 },
  rowLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, flex: 1, marginRight: 12 },
  rowIcon: { width: 22, alignItems: 'center' as const },
  rowLabel: { fontSize: 14, color: t.textSub, flexShrink: 1 },
  rowValue: { fontSize: 14, fontWeight: '700' as const, color: t.text, textAlign: 'right' as const, minWidth: 56 },

  // Notices
  noticeBox: { flexDirection: 'row' as const, gap: 8, backgroundColor: t.warningSoft, borderRadius: 12, borderWidth: 1, borderColor: t.warningBorder, padding: 12, marginBottom: 20 },
  noticeText: { flex: 1, fontSize: 13, color: t.warning, lineHeight: 19 },
  noticeSuccess: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  noticeSuccessText: { color: t.success },

  // Mistakes management (retest)
  retestCard: { backgroundColor: t.primarySoft, borderRadius: 16, borderWidth: 1, borderColor: t.primaryBorder, padding: 16, marginBottom: 20 },
  retestHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, marginBottom: 8 },
  retestIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: t.card, alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 1, borderColor: t.primaryBorder },
  retestTitle: { fontSize: 15, fontWeight: '700' as const, color: t.primaryText, flex: 1 },
  retestText: { fontSize: 13, color: t.primaryText, lineHeight: 19, marginBottom: 14 },
  retestActions: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 12 },
  retestChoiceBtn: { flexGrow: 1, flexBasis: 150, minWidth: 150, minHeight: 52, alignItems: 'center' as const, justifyContent: 'center' as const, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12 },
  retestKeepBtn: { backgroundColor: t.card, borderWidth: 1.5, borderColor: t.primary },
  retestKeepText: { fontSize: 14, fontWeight: '700' as const, color: t.primary, textAlign: 'center' as const },
  retestRemoveBtn: { flexDirection: 'row' as const, gap: 8, backgroundColor: t.dark ? '#B91C1C' : t.danger },
  retestRemoveText: { flexShrink: 1, fontSize: 14, fontWeight: '700' as const, color: '#fff', textAlign: 'center' as const },

  // Points breakdown
  pointsCard: { backgroundColor: t.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: t.border, marginBottom: 20 },
  pointRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, minHeight: 38, paddingVertical: 8 },
  pointLabel: { fontSize: 13, color: t.textSub, flex: 1, marginRight: 12 },
  pointValue: { fontSize: 15, fontWeight: '700' as const, textAlign: 'right' as const, minWidth: 64 },
  pointTotalRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginTop: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: t.border },
  pointTotalLabel: { fontSize: 16, fontWeight: '700' as const, color: t.text },
  pointTotalValue: { fontSize: 21, fontWeight: '800' as const, color: t.success },
  pointNote: { fontSize: 11, color: t.textMuted, marginTop: 8, lineHeight: 16 },

  // Bottom actions
  primaryBtn: { minHeight: 52, justifyContent: 'center' as const, alignItems: 'center' as const, backgroundColor: t.primary, borderRadius: 14, marginBottom: 16 },
  primaryBtnText: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
  secondaryBtn: { minHeight: 52, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, borderRadius: 14 },
  secondaryBtnText: { fontSize: 15, fontWeight: '600' as const, color: t.text },
});
