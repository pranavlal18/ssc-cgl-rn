import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { flattenCA, getCAData } from '../../lib/caSync';
import { formatDateISO, formatNumber, getTodayISO } from '../../lib/utils';

type IconName = keyof typeof Ionicons.glyphMap;

interface QuickAction {
  name: string;
  icon: IconName;
  route: string;
  color: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  { name: 'Topic-wise GK', icon: 'grid', route: '/(tabs)/topics', color: '#2563eb' },
  { name: 'Master Notes', icon: 'book', route: '/study/master-notes', color: '#7c3aed' },
  { name: 'Current Affairs', icon: 'newspaper', route: '/study/current-affairs', color: '#0ea5e9' },
  { name: 'PY Papers', icon: 'trophy', route: '/study/pyq', color: '#f59e0b' },
  { name: 'Aptitude', icon: 'calculator', route: '/study/aptitude', color: '#ec4899' },
  { name: 'One-Liners', icon: 'document-text', route: '/study/oneliners', color: '#059669' },
  { name: 'Flashcards', icon: 'layers', route: '/study/flashcards', color: '#dc2626' },
  { name: 'My Mistakes', icon: 'alert-circle', route: '/study/mistakes', color: '#ea580c' },
];

export default function HomeScreen() {
  const streak = useAppStore(s => s.streak);
  const coins = useAppStore(s => s.coins);
  const dailyQuizDone = useAppStore(s => s.dailyQuizDone);
  const router = useRouter();
  const today = getTodayISO();
  const isDailyDone = dailyQuizDone === today;

  const latestCA = useMemo(() => flattenCA(getCAData()).slice(0, 3), []);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.statRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Current Streak</Text>
          <Text style={styles.statValue}>🔥 {streak} Day{streak !== 1 ? 's' : ''}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Coins</Text>
          <Text style={styles.statValue}>🪙 {formatNumber(coins)}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.dailyCard, isDailyDone && styles.dailyCardDone]}
        onPress={() => router.push('/quiz/daily')}
        activeOpacity={0.85}
      >
        <View style={styles.dailyIcon}>
          <Ionicons name={isDailyDone ? 'checkmark-circle' : 'calendar'} size={28} color="#fff" />
        </View>
        <View style={styles.dailyText}>
          <Text style={styles.dailyTitle}>Daily Quiz</Text>
          <Text style={styles.dailySub}>
            {isDailyDone ? 'Completed today ✓' : '20 Questions · 15 min · Extend your streak'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={24} color="#fff" />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.improveCard}
        onPress={() => router.push('/improve' as any)}
        activeOpacity={0.85}
      >
        <View style={styles.improveIcon}>
          <Ionicons name="trending-up" size={26} color="#0f766e" />
        </View>
        <View style={styles.dailyText}>
          <Text style={styles.improveTitle}>Improve</Text>
          <Text style={styles.improveSub}>
            Weak areas · Exam pattern · Shortcuts · Today’s focus
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={24} color="#0f766e" />
      </TouchableOpacity>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          {QUICK_ACTIONS.map(action => (
            <TouchableOpacity
              key={action.name}
              style={styles.actionCard}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.8}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: `${action.color}18` }]}>
                <Ionicons name={action.icon} size={24} color={action.color} />
              </View>
              <Text style={styles.actionLabel}>{action.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {latestCA.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Latest Updates</Text>
            <TouchableOpacity onPress={() => router.push('/study/current-affairs')}>
              <Text style={styles.viewAll}>View all</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.caList}>
            {latestCA.map((item, i) => (
              <TouchableOpacity
                key={`${item.date}-${i}`}
                style={styles.caCard}
                onPress={() => router.push('/study/current-affairs')}
                activeOpacity={0.85}
              >
                <Text style={styles.caDate}>{formatDateISO(item.date)}</Text>
                <Text style={styles.caTitle} numberOfLines={2}>{item.title}</Text>
                <Text style={styles.caBody} numberOfLines={2}>{item.body}</Text>
                {item.tags.length > 0 && (
                  <Text style={styles.caMeta}>{item.tags.slice(0, 3).join(' · ')}</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  statRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  statCard: { flex: 1, padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  statLabel: { fontSize: 12, color: '#6b7280', marginBottom: 4 },
  statValue: { fontSize: 20, fontWeight: '700', color: '#111827' },
  dailyCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#2563eb', borderRadius: 14, marginBottom: 24 },
  dailyCardDone: { backgroundColor: '#059669' },
  dailyIcon: { marginRight: 12 },
  dailyText: { flex: 1 },
  dailyTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  dailySub: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  improveCard: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#ecfdf5', borderRadius: 14, borderWidth: 1, borderColor: '#a7f3d0', marginTop: -12, marginBottom: 24 },
  improveIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12, backgroundColor: '#d1fae5' },
  improveTitle: { fontSize: 16, fontWeight: '700', color: '#0f766e' },
  improveSub: { fontSize: 12, color: '#115e59', marginTop: 2 },
  section: { marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 12 },
  viewAll: { fontSize: 14, fontWeight: '600', color: '#2563eb', marginBottom: 12 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actionCard: { width: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e5e7eb' },
  actionIconWrap: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  actionLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: '#111827' },
  caList: { gap: 10 },
  caCard: { backgroundColor: '#fff', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  caDate: { fontSize: 11, fontWeight: '700', color: '#2563eb', marginBottom: 4 },
  caTitle: { fontSize: 14, fontWeight: '600', color: '#111827', marginBottom: 4, lineHeight: 20 },
  caBody: { fontSize: 13, color: '#4b5563', marginBottom: 4, lineHeight: 19 },
  caMeta: { fontSize: 11, color: '#9ca3af', textTransform: 'capitalize' },
});
