import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { formatNumber } from '@/lib/utils';
import { getCAData } from '@/lib/caSync';

const MENU_ITEMS = [
  { name: 'Mistakes', icon: 'alert-circle', screen: 'mistakes', color: '#ef4444' },
  { name: 'Bookmarks', icon: 'bookmark', screen: 'bookmarks', color: '#2563eb' },
  { name: 'Settings', icon: 'settings', screen: 'settings', color: '#6b7280' },
  { name: 'About', icon: 'information-circle', screen: 'about', color: '#7c3aed' },
];

export default function ProfileScreen() {
  const { streak, coins, bookmarks, mistakes, darkMode, toggleDarkMode } = useAppStore();
  const router = useRouter();

  const totalMistakes = Object.values(mistakes).reduce((sum: number, m: any) => sum + m.count, 0);
  const uniqueMistakes = Object.keys(mistakes).length;
  const caData = getCAData();
  const totalCA = caData.days.reduce((sum: number, d: any) => sum + d.items.length, 0);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Ionicons name="person-circle" size={64} color="#2563eb" />
        </View>
        <Text style={styles.name}>SSC CGL Aspirant</Text>
        <Text style={styles.tagline}>Preparing for 2027 Exam</Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Streak</Text>
          <Text style={styles.statValue}>🔥 {streak} Day{streak !== 1 ? 's' : ''}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Coins</Text>
          <Text style={styles.statValue}>🪙 {formatNumber(coins)}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Bookmarks</Text>
          <Text style={styles.statValue}>{bookmarks.length}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Mistakes</Text>
          <Text style={styles.statValue}>{Object.keys(mistakes).length}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.menuGrid}>
          {MENU_ITEMS.map(item => (
            <TouchableOpacity
              key={item.name}
              style={[styles.menuCard, { borderColor: item.color }]}
              onPress={() => router.push(`/${item.screen}`)}
            >
              <Ionicons name={item.icon as any} size={28} color={item.color} />
              <Text style={styles.menuLabel}>{item.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Settings</Text>
        <TouchableOpacity style={styles.settingsRow} onPress={() => {}}>
          <Ionicons name={darkMode ? 'moon' : 'sunny'} size={24} color="#2563eb" />
          <Text style={styles.settingsLabel}>Dark Mode</Text>
          <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 100 },
  header: { alignItems: 'center', paddingTop: 20, marginBottom: 24 },
  avatar: { marginBottom: 12 },
  name: { fontSize: 22, fontWeight: '700', color: '#111827' },
  tagline: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 24, gap: 12 },
  statCard: { width: '48%', backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  statLabel: { fontSize: 13, color: '#6b7280' },
  statValue: { fontSize: 24, fontWeight: '700', color: '#111827', marginTop: 4 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 12 },
  menuGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  menuCard: { width: '48%', aspectRatio: 1, borderWidth: 2, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  menuLabel: { marginTop: 8, fontSize: 14, fontWeight: '600', color: '#111827', textAlign: 'center' },
  settingsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  settingsLabel: { fontSize: 16, fontWeight: '600', color: '#111827', flex: 1, marginLeft: 12 },
});