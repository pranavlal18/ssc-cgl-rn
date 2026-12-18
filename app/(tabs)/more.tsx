import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

type IconName = keyof typeof Ionicons.glyphMap;

const MODULES: { name: string; icon: IconName; route: string; color: string; desc: string }[] = [
  { name: 'Master Notes', icon: 'book', route: '/study/master-notes', color: '#7c3aed', desc: 'Question-bank study notes' },
  { name: 'One-Liners', icon: 'document-text', route: '/study/oneliners', color: '#059669', desc: 'Quick revision facts' },
  { name: 'Flashcards', icon: 'layers', route: '/study/flashcards', color: '#dc2626', desc: 'Active recall practice' },
  { name: 'Previous Papers', icon: 'trophy', route: '/study/pyq', color: '#f59e0b', desc: 'Real exam papers' },
  { name: 'Current Affairs', icon: 'newspaper', route: '/study/current-affairs', color: '#2563eb', desc: 'Daily news highlights' },
  { name: 'Aptitude', icon: 'calculator', route: '/study/aptitude', color: '#ec4899', desc: 'Quant + Reasoning sets' },
  { name: 'Improve', icon: 'trending-up', route: '/improve', color: '#0f766e', desc: 'Weak areas & exam plan' },
  { name: 'Bookmarks', icon: 'bookmark', route: '/study/bookmarks', color: '#2563eb', desc: 'Saved questions' },
  { name: 'My Mistakes', icon: 'alert-circle', route: '/study/mistakes', color: '#ef4444', desc: 'Review wrong answers' },
];

export default function MoreScreen() {
  const router = useRouter();

  return (
    <ScrollView contentContainerStyle={styles.content}>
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

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  header: { marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  moduleCard: { width: '47%', flexGrow: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', padding: 16, borderWidth: 1, borderColor: '#e5e7eb' },
  moduleIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  moduleName: { fontSize: 15, fontWeight: '700', color: '#111827', textAlign: 'center', marginBottom: 4 },
  moduleDesc: { fontSize: 12, color: '#6b7280', textAlign: 'center' },
});
