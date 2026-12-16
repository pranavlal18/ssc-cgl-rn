import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../../store/useAppStore';
import { getCAData } from '../../lib/caSync';
import { formatNumber, getTodayISO } from '../../lib/utils';
import { useRouter } from 'expo-router';

const QUICK_ACTIONS = [
  { name: 'Topic-wise GK', icon: 'grid', screen: 'topics', color: '#2563eb' },
  { name: 'Marathon', icon: 'timer', screen: 'marathon', color: '#059669' },
  { name: 'Mock Tests', icon: 'trophy', screen: 'mock', color: '#dc2626' },
  { name: 'Master Notes', icon: 'book', screen: 'master-notes', color: '#7c3aed' },
];

export default function HomeScreen() {
  const { streak, coins, dailyQuizDone, completeDailyQuiz, toggleDarkMode, darkMode } = useAppStore();
  const router = useRouter();
  const today = getTodayISO();
  const isDailyDone = dailyQuizDone === today;

  const caData = getCAData();
  const latestCA = caData.days[0]?.items.slice(0, 3) ?? [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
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
        >
          <View style={styles.dailyIcon}>
            <Ionicons name={isDailyDone ? 'checkmark-circle' : 'calendar'} size={28} color="#fff" />
          </View>
          <View style={styles.dailyText}>
            <Text style={styles.dailyTitle}>Daily Quiz</Text>
            <Text style={styles.dailySub}>
              {isDailyDone ? 'Completed today ✓' : '20 Questions · +200 Coins'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          {QUICK_ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.name}
              style={[styles.actionCard, { borderColor: action.color }]}
              onPress={() => router.push(`/${action.screen}` as any)}
            >
              <Ionicons name={action.icon as any} size={28} color={action.color} />
              <Text style={styles.actionLabel}>{action.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {latestCA.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Latest Updates</Text>
          </View>
          <View style={styles.caList}>
            {latestCA.map((item: any, i: number) => (
              <View key={i} style={styles.caCard}>
                <Text style={styles.caTitle}>{item.title || item.q?.slice(0, 60) || 'Update'}</Text>
                <Text style={styles.caBody}>{item.explain || item.q || ''}</Text>
                <Text style={styles.caMeta}>{item.category || 'General'}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 100 },
  header: { marginBottom: 24 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  statCard: { flex: 1, marginHorizontal: 4, padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  statLabel: { fontSize: 12, color: '#6b7280', marginBottom: 4 },
  statValue: { fontSize: 20, fontWeight: '700', color: '#111827' },
  dailyCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#2563eb', borderRadius: 12 },
  dailyCardDone: { backgroundColor: '#059669' },
  dailyIcon: { marginRight: 12 },
  dailyText: { flex: 1 },
  dailyTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  dailySub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  section: { marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  actionCard: { width: '48%', aspectRatio: 1, borderWidth: 2, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  actionLabel: { marginTop: 8, fontSize: 14, fontWeight: '600', color: '#111827', textAlign: 'center' },
  caList: { gap: 10 },
  caCard: { backgroundColor: '#fff', padding: 14, borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb' },
  caTitle: { fontSize: 14, fontWeight: '600', color: '#111827', marginBottom: 4 },
  caBody: { fontSize: 13, color: '#4b5563', marginBottom: 4, lineHeight: 19 },
  caMeta: { fontSize: 11, color: '#9ca3af' },
});