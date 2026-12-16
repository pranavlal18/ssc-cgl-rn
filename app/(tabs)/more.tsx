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

const MODULES = [
  { name: 'Master Notes', icon: 'book', screen: 'master-notes', color: '#7c3aed', desc: 'Structured notes by topic' },
  { name: 'One-Liners', icon: 'document-text', screen: 'oneliners', color: '#059669', desc: 'Quick revision facts' },
  { name: 'Flashcards', icon: 'layers', screen: 'flashcards', color: '#dc2626', desc: 'Active recall practice' },
  { name: 'Previous Papers', icon: 'trophy', screen: 'pyq', color: '#f59e0b', desc: 'Actual exam papers' },
  { name: 'Current Affairs', icon: 'newspaper', screen: 'current-affairs', color: '#2563eb', desc: 'Daily updates from PIB' },
  { name: 'Aptitude', icon: 'calculator', screen: 'aptitude', color: '#ec4899', desc: 'Quant + Reasoning' },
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
            style={[styles.moduleCard, { borderColor: module.color }]}
            onPress={() => router.push(`/study/${module.screen}`)}
          >
            <View style={[styles.moduleIcon, { backgroundColor: module.color }]}>
              <Ionicons name={module.icon as any} size={28} color="#fff" />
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
  content: { padding: 16, paddingBottom: 100 },
  header: { marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  moduleCard: { width: '48%', aspectRatio: 1, borderWidth: 2, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', padding: 16 },
  moduleIcon: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  moduleName: { fontSize: 16, fontWeight: '700', color: '#111827', textAlign: 'center', marginBottom: 4 },
  moduleDesc: { fontSize: 12, color: '#6b7280', textAlign: 'center' },
});