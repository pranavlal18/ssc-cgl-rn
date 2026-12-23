import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppTheme, useThemedStyles } from '../../lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const MODULES: { name: string; icon: IconName; route: string; color: string; desc: string }[] = [
  { name: 'Study Tracker', icon: 'checkbox', route: '/study/tracker', color: '#4f46e5', desc: 'Mark studies, revise & suggestions' },
  { name: 'Search All', icon: 'search', route: '/study/search', color: '#0284c7', desc: 'Chapters, one-liners & Qs' },
  { name: 'Master Notes', icon: 'book', route: '/study/master-notes', color: '#7c3aed', desc: 'Question-bank study notes' },
  { name: 'One-Liners', icon: 'document-text', route: '/study/oneliners', color: '#059669', desc: 'Quick revision facts' },
  { name: 'GK Recall', icon: 'sparkles', route: '/study/gk-recall', color: '#0891b2', desc: 'Spaced repetition for GK facts' },
  { name: 'Reminder Centre', icon: 'alarm', route: '/study/reminders', color: '#7c3aed', desc: 'Due revisions & daily reminder' },
  { name: 'Flashcards', icon: 'layers', route: '/study/flashcards', color: '#dc2626', desc: 'Active recall practice' },
  { name: 'Previous Papers', icon: 'trophy', route: '/study/pyq', color: '#f59e0b', desc: 'SSC & RRB real papers' },
  { name: 'SM CBAT Psycho', icon: 'train', route: '/study/cbat', color: '#0284c7', desc: 'Station Master 5 batteries' },
  { name: 'Current Affairs', icon: 'newspaper', route: '/study/current-affairs', color: '#2563eb', desc: 'Daily news highlights' },
  { name: 'Aptitude', icon: 'calculator', route: '/study/aptitude', color: '#ec4899', desc: 'Quant + Reasoning sets' },
  { name: 'Speed Math', icon: 'speedometer', route: '/study/speed-math', color: '#0d9488', desc: 'Squares, cubes & tables' },
  { name: 'History', icon: 'stats-chart', route: '/improve/history', color: '#6366f1', desc: 'Mock & CBAT trends' },
  { name: 'Improve', icon: 'trending-up', route: '/improve', color: '#0f766e', desc: 'Weak areas & exam plan' },
  { name: 'Bookmarks', icon: 'bookmark', route: '/study/bookmarks', color: '#2563eb', desc: 'Saved questions' },
  { name: 'My Mistakes', icon: 'alert-circle', route: '/study/mistakes', color: '#ef4444', desc: 'Review wrong answers' },
];

export default function MoreScreen() {
  const router = useRouter();
  const styles = useThemedStyles(createStyles);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Study Modules</Text>
        <Text style={styles.subtitle}>Additional learning resources</Text>
      </View>

      <View style={styles.grid}>
        {MODULES.map(module => (
          <TouchableOpacity
            key={module.name}
            style={styles.moduleCard}
            onPress={() => router.push(module.route as any)}
            activeOpacity={0.8}
          >
            <View style={[styles.moduleIcon, { backgroundColor: module.color }]}>
              <Ionicons name={module.icon} size={24} color="#fff" />
            </View>
            <Text style={styles.moduleName}>{module.name}</Text>
            <Text style={styles.moduleDesc}>{module.desc}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  header: { marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '700' as const, color: t.text },
  subtitle: { fontSize: 14, color: t.textSub, marginTop: 4 },
  grid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 12 },
  moduleCard: { width: '47%' as const, flexGrow: 1, borderRadius: 16, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: t.card, padding: 16, borderWidth: 1, borderColor: t.border },
  moduleIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center' as const, justifyContent: 'center' as const, marginBottom: 10 },
  moduleName: { fontSize: 15, fontWeight: '700' as const, color: t.text, textAlign: 'center' as const, marginBottom: 4 },
  moduleDesc: { fontSize: 12, color: t.textSub, textAlign: 'center' as const },
});
