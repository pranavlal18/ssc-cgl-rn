import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '../../../store/useAppStore';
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
  const totalCoins = useAppStore(s => s.coins);
  const streak = useAppStore(s => s.streak);
  const removeMistakes = useAppStore(s => s.removeMistakes);
  const [retestChoice, setRetestChoice] = useState<'kept' | 'removed' | null>(null);

  const mode = param(params.mode) || 'practice';
  const coins = Number(param(params.coins)) || 0;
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
        ? parsed.filter((x): x is string => typeof x === 'string' && x.split('|').length === 3)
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
          <Text style={[styles.statValue, { color: coins >= 0 ? '#059669' : '#dc2626' }]}>
            {coins > 0 ? '+' : ''}{coins}
          </Text>
          <Text style={styles.statLabel}>Coins Earned</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{formatNumber(totalCoins)}</Text>
          <Text style={styles.statLabel}>Total Coins</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>🔥 {streak}</Text>
          <Text style={styles.statLabel}>Daily Streak</Text>
        </View>
      </View>

      <View style={styles.breakdownCard}>
        <Text style={styles.breakdownTitle}>Answer Summary</Text>
        <Row icon="checkmark-circle" color="#059669" label="Correct" value={String(correct)} />
        <Row icon="close-circle" color="#dc2626" label="Wrong" value={String(wrong)} />
        <Row icon="remove-circle" color="#6b7280" label="Skipped" value={String(skipped)} />
        <Row icon="list" color="#2563eb" label="Total Questions" value={String(total)} />
        <Row icon="flame" color="#f59e0b" label="Best Streak" value={`${maxStreak}`} />
        <Row icon="time" color="#7c3aed" label="Time Taken" value={formatTime(timeSpent)} last />
      </View>

      {mode === 'retest' && retestChoice === null && correctQids.length > 0 && (
        <View style={styles.retestCard}>
          <View style={styles.retestHeader}>
            <Ionicons name="school-outline" size={20} color="#2563eb" />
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
          <Ionicons name="checkmark-circle" size={18} color="#059669" />
          <Text style={[styles.noticeText, styles.noticeSuccessText]}>
            Removed {correctQids.length} corrected {correctQids.length === 1 ? 'question' : 'questions'} from
            your mistakes.
          </Text>
        </View>
      )}

      {mode === 'retest' && retestChoice === 'kept' && (
        <View style={styles.noticeBox}>
          <Ionicons name="information-circle" size={18} color="#92400e" />
          <Text style={styles.noticeText}>Kept in your mistakes for another retest.</Text>
        </View>
      )}

      {alreadyCompleted ? (
        <View style={styles.noticeBox}>
          <Ionicons name="information-circle" size={18} color="#92400e" />
          <Text style={styles.noticeText}>
            You already completed this set, so no coins were awarded this time. Practice still counts — keep revising!
          </Text>
        </View>
      ) : (
        <View style={styles.coinsCard}>
          <Text style={styles.breakdownTitle}>Coin Breakdown</Text>
          {breakdown.map(item => (
            <View key={item.label} style={styles.coinRow}>
              <Text style={styles.coinLabel}>
                {item.label}
                {item.count > 1 ? ` ×${item.count}` : ''}
              </Text>
              <Text style={[styles.coinValue, { color: item.amount >= 0 ? '#059669' : '#dc2626' }]}>
                {item.amount > 0 ? '+' : ''}{item.amount}
              </Text>
            </View>
          ))}
          <View style={styles.coinTotalRow}>
            <Text style={styles.coinTotalLabel}>Total earned</Text>
            <Text style={styles.coinTotalValue}>{coins > 0 ? '+' : ''}{coins}</Text>
          </View>
        </View>
      )}

      <TouchableOpacity style={styles.primaryBtn} onPress={goBackOrHome} activeOpacity={0.85}>
        <Text style={styles.primaryBtnText}>Done</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.replace('/(tabs)/home')}>
        <Ionicons name="home-outline" size={18} color="#374151" />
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  header: { alignItems: 'center', marginTop: 8, marginBottom: 20 },
  modeLabel: { fontSize: 13, fontWeight: '700', color: '#2563eb', marginTop: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  resultTitle: { fontSize: 26, fontWeight: '700', color: '#111827', marginTop: 4 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 16 },
  statCard: { width: '48%', flexGrow: 1, backgroundColor: '#fff', borderRadius: 14, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  statValue: { fontSize: 24, fontWeight: '700', color: '#111827' },
  statLabel: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  breakdownCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 14 },
  breakdownTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  rowLast: { borderBottomWidth: 0 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLabel: { fontSize: 14, color: '#374151' },
  rowValue: { fontSize: 14, fontWeight: '700', color: '#111827' },
  noticeBox: { flexDirection: 'row', gap: 8, backgroundColor: '#fffbeb', borderRadius: 12, borderWidth: 1, borderColor: '#fde68a', padding: 12, marginBottom: 14 },
  noticeText: { flex: 1, fontSize: 13, color: '#92400e', lineHeight: 19 },
  noticeSuccess: { backgroundColor: '#f0fdf4', borderColor: '#a7f3d0' },
  noticeSuccessText: { color: '#065f46' },
  retestCard: { backgroundColor: '#eff6ff', borderRadius: 14, borderWidth: 1, borderColor: '#bfdbfe', padding: 16, marginBottom: 14 },
  retestHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  retestTitle: { fontSize: 15, fontWeight: '700', color: '#1e3a8a', flex: 1 },
  retestText: { fontSize: 13, color: '#1e40af', lineHeight: 19, marginBottom: 12 },
  retestActions: { flexDirection: 'row', gap: 10 },
  retestChoiceBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 10 },
  retestKeepBtn: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#bfdbfe' },
  retestKeepText: { fontSize: 14, fontWeight: '700', color: '#1e40af' },
  retestRemoveBtn: { backgroundColor: '#dc2626' },
  retestRemoveText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  coinsCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 16 },
  coinRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7 },
  coinLabel: { fontSize: 13, color: '#374151', flex: 1, marginRight: 8 },
  coinValue: { fontSize: 14, fontWeight: '700' },
  coinTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  coinTotalLabel: { fontSize: 15, fontWeight: '700', color: '#111827' },
  coinTotalValue: { fontSize: 18, fontWeight: '800', color: '#059669' },
  coinNote: { fontSize: 11, color: '#9ca3af', marginTop: 8, lineHeight: 16 },
  primaryBtn: { backgroundColor: '#2563eb', paddingVertical: 15, borderRadius: 12, alignItems: 'center', marginBottom: 10 },
  primaryBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#f3f4f6', paddingVertical: 14, borderRadius: 12 },
  secondaryBtnText: { fontSize: 15, fontWeight: '600', color: '#374151' },
});
