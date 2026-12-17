import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ExamIntroProps {
  icon?: keyof typeof Ionicons.glyphMap;
  accent?: string;
  title: string;
  subtitle?: string;
  meta: { label: string; value: string }[];
  rules: string[];
  onStart: () => void;
  startLabel?: string;
}

/** Shared pre-exam card so a timed test never starts on an accidental tap. */
export function ExamIntro({
  icon = 'document-text',
  accent = '#2563eb',
  title,
  subtitle,
  meta,
  rules,
  onStart,
  startLabel = 'Start Test',
}: ExamIntroProps) {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={[styles.iconWrap, { backgroundColor: `${accent}18` }]}>
          <Ionicons name={icon} size={34} color={accent} />
        </View>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

        <View style={styles.metaRow}>
          {meta.map(m => (
            <View key={m.label} style={styles.metaItem}>
              <Text style={styles.metaValue}>{m.value}</Text>
              <Text style={styles.metaLabel}>{m.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.rulesBox}>
          <Text style={styles.rulesTitle}>Instructions</Text>
          {rules.map((rule, i) => (
            <Text key={i} style={styles.rule}>
              • {rule}
            </Text>
          ))}
        </View>

        <TouchableOpacity style={[styles.startBtn, { backgroundColor: accent }]} onPress={onStart} activeOpacity={0.85}>
          <Ionicons name="play" size={18} color="#fff" />
          <Text style={styles.startBtnText}>{startLabel}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e5e7eb', padding: 20 },
  iconWrap: { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '700', color: '#111827', lineHeight: 29 },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 6, lineHeight: 20 },
  metaRow: { flexDirection: 'row', marginTop: 18, marginBottom: 16, backgroundColor: '#f8fafc', borderRadius: 12, paddingVertical: 12 },
  metaItem: { flex: 1, alignItems: 'center' },
  metaValue: { fontSize: 16, fontWeight: '700', color: '#111827' },
  metaLabel: { fontSize: 11, color: '#6b7280', marginTop: 2 },
  rulesBox: { backgroundColor: '#eff6ff', borderRadius: 12, padding: 14, marginBottom: 18 },
  rulesTitle: { fontSize: 13, fontWeight: '700', color: '#1e3a8a', marginBottom: 6 },
  rule: { fontSize: 13, color: '#1e3a8a', lineHeight: 20 },
  startBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 15, borderRadius: 12 },
  startBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
