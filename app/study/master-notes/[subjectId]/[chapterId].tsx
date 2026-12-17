import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  examWeightColor,
  examWeightLabel,
  getMasterNote,
  NoteBlock,
} from '@/lib/notes';
import { param } from '@/lib/utils';

export default function MasterNoteReaderScreen() {
  const params = useLocalSearchParams<{ subjectId?: string; chapterId?: string }>();
  const subjectId = param(params.subjectId);
  const chapterId = param(params.chapterId);
  const router = useRouter();

  const note = useMemo(() => getMasterNote(subjectId, chapterId), [subjectId, chapterId]);

  if (!note) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Master Notes' }} />
        <Text style={styles.error}>Note not found</Text>
      </View>
    );
  }

  const weightColor = examWeightColor(note.examWeight);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: note.title }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Text style={styles.title}>{note.title}</Text>
          <Text style={styles.subtitle}>{note.subtitle}</Text>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, { backgroundColor: `${weightColor}18` }]}>
              <Text style={[styles.badgeText, { color: weightColor }]}>
                {examWeightLabel(note.examWeight)} WEIGHT
              </Text>
            </View>
            <View style={styles.badgeNeutral}>
              <Ionicons name="time-outline" size={13} color="#4b5563" />
              <Text style={styles.badgeNeutralText}>{note.readTimeMin} min read</Text>
            </View>
          </View>
        </View>

        {note.blocks.map((block, index) => (
          <NoteBlockView key={index} block={block} />
        ))}

        <TouchableOpacity
          style={styles.practiceBtn}
          onPress={() =>
            router.push({
              pathname: '/chapter/[topicId]/[chapterId]',
              params: { topicId: subjectId, chapterId },
            })
          }
          activeOpacity={0.85}
        >
          <Ionicons name="create-outline" size={18} color="#fff" />
          <Text style={styles.practiceBtnText}>Practice this chapter</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function NoteBlockView({ block }: { block: NoteBlock }) {
  if (block.type === 'section') {
    return (
      <View style={styles.block}>
        <Text style={styles.heading}>{block.heading}</Text>
        <Text style={styles.paragraph}>{block.body}</Text>
      </View>
    );
  }
  if (block.type === 'key_facts') {
    return (
      <View style={styles.block}>
        <Text style={styles.heading}>{block.heading}</Text>
        {block.items.map((item, i) => (
          <View key={i} style={styles.factRow}>
            <View style={styles.bulletDot} />
            <Text style={styles.factText}>{item}</Text>
          </View>
        ))}
      </View>
    );
  }
  if (block.type === 'table') {
    return (
      <View style={styles.block}>
        <Text style={styles.heading}>{block.heading}</Text>
        <View style={styles.table}>
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.tableHeaderCell, styles.cellLeft]}>{block.headers[0]}</Text>
            <Text style={[styles.tableHeaderCell, styles.cellRight]}>{block.headers[1]}</Text>
          </View>
          {block.rows.map((row, i) => (
            <View
              key={i}
              style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}
            >
              <Text style={[styles.tableCell, styles.cellLeft]}>{row[0]}</Text>
              <Text style={[styles.tableCellAnswer, styles.cellRight]}>{row[1]}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }
  // callout
  const isTip = block.kind === 'tip';
  return (
    <View style={[styles.callout, isTip ? styles.calloutTip : styles.calloutSuccess]}>
      <View style={styles.calloutHeader}>
        <Ionicons
          name={isTip ? 'bulb' : 'sparkles'}
          size={18}
          color={isTip ? '#b45309' : '#047857'}
        />
        <Text style={[styles.calloutTitle, { color: isTip ? '#92400e' : '#065f46' }]}>
          {block.title}
        </Text>
      </View>
      <Text style={[styles.calloutBody, { color: isTip ? '#78350f' : '#064e3b' }]}>
        {block.body}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 48 },
  hero: { marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '700', color: '#111827', lineHeight: 29 },
  subtitle: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  badgeNeutral: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f3f4f6', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeNeutralText: { fontSize: 11, fontWeight: '600', color: '#4b5563' },
  block: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e5e7eb', padding: 16, marginBottom: 12 },
  heading: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 10 },
  paragraph: { fontSize: 14, color: '#374151', lineHeight: 21 },
  factRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginBottom: 8 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#7c3aed', marginTop: 7 },
  factText: { flex: 1, fontSize: 14, color: '#374151', lineHeight: 21 },
  table: { borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#e5e7eb' },
  tableHeaderRow: { flexDirection: 'row', backgroundColor: '#f3f4f6', paddingVertical: 9, paddingHorizontal: 10 },
  tableHeaderCell: { fontSize: 12, fontWeight: '700', color: '#374151' },
  tableRow: { flexDirection: 'row', paddingVertical: 9, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  tableRowAlt: { backgroundColor: '#fafafa' },
  tableCell: { fontSize: 13, color: '#374151', lineHeight: 18 },
  tableCellAnswer: { fontSize: 13, color: '#065f46', fontWeight: '600', lineHeight: 18 },
  cellLeft: { flex: 3, paddingRight: 8 },
  cellRight: { flex: 2 },
  callout: { borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1 },
  calloutTip: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  calloutSuccess: { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' },
  calloutHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  calloutTitle: { fontSize: 14, fontWeight: '700' },
  calloutBody: { fontSize: 13, lineHeight: 20 },
  practiceBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, marginTop: 4 },
  practiceBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});
