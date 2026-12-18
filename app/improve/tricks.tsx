import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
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

type Filter = TrickSubject | 'all';

export default function TricksScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);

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
              <Ionicons name="flash" size={13} color="#b45309" />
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
                  color="#9ca3af"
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
        <Ionicons name="bulb-outline" size={16} color="#6b7280" />
        <Text style={styles.footerText}>
          Shortcuts supplement understanding — practise each one on actual questions in the
          question bank and aptitude sets.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 44 },
  todayCard: {
    backgroundColor: '#fffbeb',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fde68a',
    padding: 16,
    marginBottom: 18,
  },
  todayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  todayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  todayBadgeText: { fontSize: 10, fontWeight: '800', color: '#b45309', letterSpacing: 0.5 },
  todaySubject: { fontSize: 11, fontWeight: '600', color: '#92400e', flexShrink: 1 },
  todayTitle: { fontSize: 17, fontWeight: '800', color: '#78350f' },
  todayTrick: { fontSize: 13, color: '#78350f', lineHeight: 20, marginTop: 6 },
  todayExampleBox: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  todayExampleLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#b45309',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  todayExample: { fontSize: 12, color: '#451a03', lineHeight: 18 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  sectionHint: { fontSize: 12, color: '#6b7280', lineHeight: 18, marginTop: 3, marginBottom: 10 },
  chipScroll: { marginBottom: 12, marginHorizontal: -16 },
  chipRow: { paddingHorizontal: 16, gap: 8 },
  filterChip: {
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  filterText: { fontSize: 12, fontWeight: '600', color: '#4b5563' },
  filterTextActive: { color: '#fff', fontWeight: '700' },
  emptyBox: { backgroundColor: '#fff', borderRadius: 14, padding: 20, alignItems: 'center' },
  emptyText: { fontSize: 13, color: '#6b7280' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 14,
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 8 },
  subjectDot: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  subjectDotText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  topicText: { flex: 1, fontSize: 11, color: '#6b7280', fontWeight: '600' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#111827', lineHeight: 20 },
  previewText: { fontSize: 12, color: '#9ca3af', marginTop: 4 },
  cardBody: { marginTop: 8 },
  trickText: { fontSize: 13, color: '#374151', lineHeight: 20 },
  exampleBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    borderLeftWidth: 3,
    padding: 10,
    marginTop: 10,
  },
  exampleLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  exampleText: { fontSize: 12, color: '#1f2937', lineHeight: 18 },
  footerNote: { flexDirection: 'row', gap: 8, marginTop: 10, paddingHorizontal: 4 },
  footerText: { flex: 1, fontSize: 11, color: '#6b7280', lineHeight: 17 },
});
