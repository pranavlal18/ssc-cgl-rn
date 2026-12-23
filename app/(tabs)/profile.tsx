import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { formatNumber } from '../../lib/utils';

type IconName = keyof typeof Ionicons.glyphMap;

const MENU_ITEMS: { name: string; icon: IconName; route: string; color: string }[] = [
  { name: 'History', icon: 'stats-chart', route: '/improve/history', color: '#059669' },
  { name: 'Mistakes', icon: 'alert-circle', route: '/study/mistakes', color: '#ef4444' },
  { name: 'Bookmarks', icon: 'bookmark', route: '/study/bookmarks', color: '#2563eb' },
  { name: 'Settings', icon: 'settings', route: '/settings', color: '#6b7280' },
  { name: 'About', icon: 'information-circle', route: '/about', color: '#7c3aed' },
];

export default function ProfileScreen() {
  const streak = useAppStore(s => s.streak);
  const points = useAppStore(s => s.points);
  const bookmarks = useAppStore(s => s.bookmarks);
  const mistakes = useAppStore(s => s.mistakes);
  const darkMode = useAppStore(s => s.darkMode);
  const toggleDarkMode = useAppStore(s => s.toggleDarkMode);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const uniqueMistakes = Object.keys(mistakes).length;
  const examTitle =
    activeExam === 'rrb_ntpc_sm'
      ? 'RRB NTPC · Station Master'
      : activeExam === 'both'
        ? 'SSC CGL & RRB NTPC SM'
        : 'SSC CGL Aspirant';
  const examTagline =
    activeExam === 'rrb_ntpc_sm'
      ? 'CBT-1 · CBT-2 Level-6 · CBAT Psycho Prep'
      : activeExam === 'both'
        ? 'Dual Track: SSC CGL + RRB Station Master'
        : 'Preparing for the 2027 exam';

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Ionicons name="person-circle" size={72} color={theme.primary} />
        </View>
        <Text style={styles.name}>{examTitle}</Text>
        <Text style={styles.tagline}>{examTagline}</Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Streak</Text>
          <Text style={styles.statValue}>🔥 {streak}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Points</Text>
          <Text style={styles.statValue}>★ {formatNumber(points)}</Text>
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
            <Ionicons name={darkMode ? 'moon' : 'sunny'} size={22} color={theme.primary} />
            <Text style={styles.settingsLabel}>Dark Mode</Text>
          </View>
          <Switch
            value={darkMode}
            onValueChange={toggleDarkMode}
            thumbColor={theme.primary}
            trackColor={{ false: theme.border, true: theme.primaryBorder }}
          />
        </View>
        <TouchableOpacity style={styles.settingsRow} onPress={() => router.push('/settings')}>
          <View style={styles.settingsLeft}>
            <Ionicons name="settings" size={22} color={theme.primary} />
            <Text style={styles.settingsLabel}>All Settings</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  content: { padding: 16, paddingBottom: 40, backgroundColor: t.bg },
  header: { alignItems: 'center' as const, paddingTop: 8, marginBottom: 20 },
  avatar: { marginBottom: 6 },
  name: { fontSize: 22, fontWeight: '700' as const, color: t.text },
  tagline: { fontSize: 14, color: t.textSub, marginTop: 4 },
  statsRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, justifyContent: 'space-between' as const, marginBottom: 20, gap: 10 },
  statCard: { width: '47%' as const, flexGrow: 1, backgroundColor: t.card, borderRadius: 14, padding: 16, alignItems: 'center' as const, borderWidth: 1, borderColor: t.border },
  statLabel: { fontSize: 13, color: t.textSub },
  statValue: { fontSize: 22, fontWeight: '700' as const, color: t.text, marginTop: 4 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 17, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  menuGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 10 },
  menuCard: { width: '47%' as const, flexGrow: 1, flexDirection: 'row' as const, alignItems: 'center' as const, borderRadius: 14, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, padding: 14 },
  menuIconWrap: { width: 38, height: 38, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 10 },
  menuLabel: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  settingsRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, marginBottom: 8 },
  settingsLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10 },
  settingsLabel: { fontSize: 15, fontWeight: '600' as const, color: t.text },
});
