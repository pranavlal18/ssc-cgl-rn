import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { formatNumber } from '../../lib/utils';

type IconName = keyof typeof Ionicons.glyphMap;

const MENU_ITEMS: { name: string; icon: IconName; route: string; color: string }[] = [
  { name: 'Mistakes', icon: 'alert-circle', route: '/study/mistakes', color: '#ef4444' },
  { name: 'Bookmarks', icon: 'bookmark', route: '/study/bookmarks', color: '#2563eb' },
  { name: 'Settings', icon: 'settings', route: '/settings', color: '#6b7280' },
  { name: 'About', icon: 'information-circle', route: '/about', color: '#7c3aed' },
];

export default function ProfileScreen() {
  const streak = useAppStore(s => s.streak);
  const coins = useAppStore(s => s.coins);
  const bookmarks = useAppStore(s => s.bookmarks);
  const mistakes = useAppStore(s => s.mistakes);
  const darkMode = useAppStore(s => s.darkMode);
  const toggleDarkMode = useAppStore(s => s.toggleDarkMode);
  const router = useRouter();

  const uniqueMistakes = Object.keys(mistakes).length;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Ionicons name="person-circle" size={72} color="#2563eb" />
        </View>
        <Text style={styles.name}>SSC CGL Aspirant</Text>
        <Text style={styles.tagline}>Preparing for the 2027 exam</Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Streak</Text>
          <Text style={styles.statValue}>🔥 {streak}</Text>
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
          <Text style={styles.statValue}>{uniqueMistakes}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Shortcuts</Text>
        <View style={styles.menuGrid}>
          {MENU_ITEMS.map(item => (
            <TouchableOpacity
              key={item.name}
              style={styles.menuCard}
              onPress={() => router.push(item.route as any)}
              activeOpacity={0.8}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: `${item.color}18` }]}>
                <Ionicons name={item.icon} size={24} color={item.color} />
              </View>
              <Text style={styles.menuLabel}>{item.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.settingsRow}>
          <View style={styles.settingsLeft}>
            <Ionicons name={darkMode ? 'moon' : 'sunny'} size={22} color="#2563eb" />
            <Text style={styles.settingsLabel}>Dark Mode</Text>
          </View>
          <Switch
            value={darkMode}
            onValueChange={toggleDarkMode}
            thumbColor="#2563eb"
            trackColor={{ false: '#e5e7eb', true: '#bfdbfe' }}
          />
        </View>
        <TouchableOpacity style={styles.settingsRow} onPress={() => router.push('/settings')}>
          <View style={styles.settingsLeft}>
            <Ionicons name="settings" size={22} color="#2563eb" />
            <Text style={styles.settingsLabel}>All Settings</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  header: { alignItems: 'center', paddingTop: 8, marginBottom: 20 },
  avatar: { marginBottom: 6 },
  name: { fontSize: 22, fontWeight: '700', color: '#111827' },
  tagline: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 20, gap: 10 },
  statCard: { width: '47%', flexGrow: 1, backgroundColor: '#fff', borderRadius: 14, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  statLabel: { fontSize: 13, color: '#6b7280' },
  statValue: { fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 4 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 10 },
  menuGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  menuCard: { width: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', padding: 14 },
  menuIconWrap: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  menuLabel: { fontSize: 15, fontWeight: '600', color: '#111827' },
  settingsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 8 },
  settingsLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  settingsLabel: { fontSize: 15, fontWeight: '600', color: '#111827' },
});
