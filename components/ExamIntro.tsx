import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppTheme, useTheme, useThemedStyles } from '../lib/theme';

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
  accent,
  title,
  subtitle,
  meta,
  rules,
  onStart,
  startLabel = 'Start Test',
}: ExamIntroProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const accentColor = accent ?? theme.primary;
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={[styles.iconWrap, { backgroundColor: `${accentColor}22` }]}>
          <Ionicons name={icon} size={34} color={accentColor} />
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

        <TouchableOpacity style={[styles.startBtn, { backgroundColor: accentColor }]} onPress={onStart} activeOpacity={0.85}>
          <Ionicons name="play" size={18} color="#fff" />
          <Text style={styles.startBtnText}>{startLabel}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border, padding: 20 },
  iconWrap: { width: 64, height: 64, borderRadius: 18, alignItems: 'center' as const, justifyContent: 'center' as const, marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '700' as const, color: t.text, lineHeight: 29 },
  subtitle: { fontSize: 14, color: t.textSub, marginTop: 6, lineHeight: 20 },
  metaRow: { flexDirection: 'row' as const, marginTop: 18, marginBottom: 16, backgroundColor: t.bg, borderRadius: 12, paddingVertical: 12 },
  metaItem: { flex: 1, alignItems: 'center' as const },
  metaValue: { fontSize: 16, fontWeight: '700' as const, color: t.text },
  metaLabel: { fontSize: 11, color: t.textSub, marginTop: 2 },
  rulesBox: { backgroundColor: t.primarySoft, borderRadius: 12, padding: 14, marginBottom: 18 },
  rulesTitle: { fontSize: 13, fontWeight: '700' as const, color: t.primaryText, marginBottom: 6 },
  rule: { fontSize: 13, color: t.primaryText, lineHeight: 20 },
  startBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, paddingVertical: 15, borderRadius: 12 },
  startBtnText: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
});
