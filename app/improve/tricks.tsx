import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  TRICKS,
  TRICK_SUBJECTS,
  TrickSubject,
  getTrickOfDay,
  getTricksBySubject,
  trickSubjectColor,
  trickSubjectLabel,
} from '../../lib/strategy';
import { getTodayISO } from '../../lib/utils';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';

type Filter = TrickSubject | 'all';

export default function TricksScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const today = getTodayISO();
  const trickOfDay = useMemo(() => getTrickOfDay(today), [today]);
  const list = useMemo(() => getTricksBySubject(filter), [filter]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: TRICKS.length };
    for (const s of TRICK_SUBJECTS) map[s.id] = 0;
    for (const t of TRICKS) map[t.subject] = (map[t.subject] ?? 0) + 1;
    return map;
  }, []);

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    ...TRICK_SUBJECTS.map(s => ({ id: s.id as Filter, label: s.label })),
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {trickOfDay && (
        <View style={styles.todayCard}>
          <View style={styles.todayHeader}>
            <View style={styles.todayBadge}>
              <Ionicons name="flash" size={13} color={theme.warning} />
              <Text style={styles.todayBadgeText}>TRICK OF THE DAY</Text>
            </View>
            <Text style={styles.todaySubject}>
              {trickSubjectLabel(trickOfDay.subject)} · {trickOfDay.topic}
            </Text>
          </View>
          <Text style={styles.todayTitle}>{trickOfDay.title}</Text>
          <Text style={styles.todayTrick}>{trickOfDay.trick}</Text>
          {trickOfDay.example ? (
            <View style={styles.todayExampleBox}>
              <Text style={styles.todayExampleLabel}>Example</Text>
              <Text style={styles.todayExample}>{trickOfDay.example}</Text>
            </View>
          ) : null}
        </View>
      )}

      <Text style={styles.sectionTitle}>
        {TRICKS.length} Shortcuts & Tricks
      </Text>
      <Text style={styles.sectionHint}>
        Tap a card to open the trick and a worked example. Curated for SSC CGL Tier-I and Tier-II.
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        style={styles.chipScroll}
      >
        {filters.map(f => {
          const active = filter === f.id;
          const color = f.id === 'all' ? '#1d4ed8' : trickSubjectColor(f.id);
          return (
            <TouchableOpacity
              key={f.id}
              style={[
                styles.filterChip,
                active && { backgroundColor: color, borderColor: color },
              ]}
              onPress={() => setFilter(f.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {f.label} · {counts[f.id] ?? 0}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {list.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No tricks in this subject yet.</Text>
        </View>
      ) : (
        list.map(trick => {
          const open = openId === trick.id;
          const color = trickSubjectColor(trick.subject);
          return (
            <TouchableOpacity
              key={trick.id}
              style={styles.card}
              onPress={() => setOpenId(open ? null : trick.id)}
              activeOpacity={0.85}
            >
              <View style={styles.cardTop}>
                <View style={[styles.subjectDot, { backgroundColor: `${color}1A` }]}>
                  <Text style={[styles.subjectDotText, { color }]}>
                    {trickSubjectLabel(trick.subject)}
                  </Text>
                </View>
                <Text style={styles.topicText} numberOfLines={1}>
                  {trick.topic}
                </Text>
                <Ionicons
                  name={open ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={theme.textMuted}
                />
              </View>
              <Text style={styles.cardTitle}>{trick.title}</Text>
              {open ? (
                <View style={styles.cardBody}>
                  <Text style={styles.trickText}>{trick.trick}</Text>
                  {trick.example ? (
                    <View style={[styles.exampleBox, { borderLeftColor: color }]}>
                      <Text style={styles.exampleLabel}>Example</Text>
                      <Text style={styles.exampleText}>{trick.example}</Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <Text style={styles.previewText} numberOfLines={1}>
                  {trick.trick}
                </Text>
              )}
            </TouchableOpacity>
          );
        })
      )}

      <View style={styles.footerNote}>
        <Ionicons name="bulb-outline" size={16} color={theme.textSub} />
        <Text style={styles.footerText}>
          Shortcuts supplement understanding — practise each one on actual questions in the
          question bank and aptitude sets.
        </Text>
      </View>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 44 },
  todayCard: {
    backgroundColor: t.warningSoft,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.warningBorder,
    padding: 16,
    marginBottom: 18,
  },
  todayHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 8,
    gap: 8,
  },
  todayBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: t.card,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  todayBadgeText: { fontSize: 10, fontWeight: '800' as const, color: t.warning, letterSpacing: 0.5 },
  todaySubject: { fontSize: 11, fontWeight: '600' as const, color: t.warning, flexShrink: 1 },
  todayTitle: { fontSize: 17, fontWeight: '800' as const, color: t.text },
  todayTrick: { fontSize: 13, color: t.textSub, lineHeight: 20, marginTop: 6 },
  todayExampleBox: {
    backgroundColor: t.card,
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: t.warningBorder,
  },
  todayExampleLabel: {
    fontSize: 10,
    fontWeight: '800' as const,
    color: t.warning,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  todayExample: { fontSize: 12, color: t.text, lineHeight: 18 },
  sectionTitle: { fontSize: 17, fontWeight: '700' as const, color: t.text },
  sectionHint: { fontSize: 12, color: t.textSub, lineHeight: 18, marginTop: 3, marginBottom: 10 },
  chipScroll: { marginBottom: 12, marginHorizontal: -16 },
  chipRow: { paddingHorizontal: 16, gap: 8 },
  filterChip: {
    backgroundColor: t.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: t.border,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  filterText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  filterTextActive: { color: '#fff', fontWeight: '700' as const },
  emptyBox: { backgroundColor: t.card, borderRadius: 14, padding: 20, alignItems: 'center' as const },
  emptyText: { fontSize: 13, color: t.textSub },
  card: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row' as const, alignItems: 'center' as const, marginBottom: 6, gap: 8 },
  subjectDot: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  subjectDotText: { fontSize: 10, fontWeight: '800' as const, letterSpacing: 0.3 },
  topicText: { flex: 1, fontSize: 11, color: t.textSub, fontWeight: '600' as const },
  cardTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text, lineHeight: 20 },
  previewText: { fontSize: 12, color: t.textMuted, marginTop: 4 },
  cardBody: { marginTop: 8 },
  trickText: { fontSize: 13, color: t.textSub, lineHeight: 20 },
  exampleBox: {
    backgroundColor: t.bg,
    borderRadius: 8,
    borderLeftWidth: 3,
    padding: 10,
    marginTop: 10,
  },
  exampleLabel: {
    fontSize: 10,
    fontWeight: '800' as const,
    color: t.textSub,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  exampleText: { fontSize: 12, color: t.text, lineHeight: 18 },
  footerNote: { flexDirection: 'row' as const, gap: 8, marginTop: 10, paddingHorizontal: 4 },
  footerText: { flex: 1, fontSize: 11, color: t.textSub, lineHeight: 17 },
});
