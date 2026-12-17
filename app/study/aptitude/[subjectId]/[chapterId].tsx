import React from 'react';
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
  AptitudeSet,
  countAptitudeChapter,
  countAptitudeType,
  getAptitudeChapter,
  getAptitudeSubject,
} from '@/lib/data';
import { formatNumber, param } from '@/lib/utils';

function tierLabel(tier: number): string {
  if (tier === 1) return 'Foundation';
  if (tier === 2) return 'Moderate';
  if (tier === 3) return 'Difficult';
  return `Tier ${tier}`;
}

function tierColor(tier: number): string {
  if (tier === 1) return '#059669';
  if (tier === 2) return '#d97706';
  if (tier === 3) return '#dc2626';
  return '#6b7280';
}

function setLabel(set: AptitudeSet): string {
  return set.name || set.id.replace(/_/g, ' ');
}

export default function AptitudeChapterScreen() {
  const params = useLocalSearchParams<{ subjectId?: string; chapterId?: string }>();
  const subjectId = param(params.subjectId);
  const chapterId = param(params.chapterId);
  const router = useRouter();
  const subject = getAptitudeSubject(subjectId);
  const chapter = getAptitudeChapter(subjectId, chapterId);

  if (!subject || !chapter) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Aptitude' }} />
        <Text style={styles.error}>Chapter not found</Text>
      </View>
    );
  }

  const openSet = (typeId: string, levelId: string, setIndex: number) => {
    router.push({
      pathname: '/study/aptitude/play',
      params: {
        subjectId,
        chapterId,
        typeId,
        levelId,
        setIndex: String(setIndex),
      },
    });
  };

  const renderSet = (typeId: string, levelId: string, set: AptitudeSet, index: number) => {
    const color = tierColor(set.tier);
    return (
      <TouchableOpacity
        key={`${levelId || 'main'}-${set.id}-${index}`}
        style={styles.setRow}
        onPress={() => openSet(typeId, levelId, index)}
        activeOpacity={0.8}
      >
        <View style={styles.setIcon}>
          <Ionicons name="play" size={14} color="#d97706" />
        </View>
        <View style={styles.setInfo}>
          <Text style={styles.setName}>{setLabel(set)}</Text>
          <Text style={styles.setMeta}>
            {set.questions.length} Questions
          </Text>
        </View>
        <View style={[styles.tierBadge, { backgroundColor: `${color}18` }]}>
          <Text style={[styles.tierText, { color }]}>{tierLabel(set.tier)}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: chapter.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.chapterTitle}>
            {chapter.emoji ? `${chapter.emoji}  ` : ''}
            {chapter.name}
          </Text>
          <Text style={styles.chapterSub}>
            {subject.name} · {chapter.types.length} Types · {formatNumber(countAptitudeChapter(chapter))} Questions
          </Text>
          <View style={styles.tipBox}>
            <Ionicons name="information-circle" size={16} color="#92400e" />
            <Text style={styles.tipText}>
              Aptitude practice shows instant answers and explanations without affecting your coins or streak.
            </Text>
          </View>
        </View>

        {chapter.types.map(type => (
          <View key={type.id} style={styles.typeCard}>
            <View style={styles.typeHeader}>
              <Text style={styles.typeName}>{type.name}</Text>
              <Text style={styles.typeCount}>{formatNumber(countAptitudeType(type))} Q</Text>
            </View>

            {type.sets.length > 0 && (
              <View style={styles.group}>
                <Text style={styles.groupLabel}>Practice Sets</Text>
                <View style={styles.setsList}>
                  {type.sets.map((set, i) => renderSet(type.id, '', set, i))}
                </View>
              </View>
            )}

            {type.levels.map(level => (
              <View key={level.id} style={styles.group}>
                <Text style={styles.groupLabel}>{level.name}</Text>
                <View style={styles.setsList}>
                  {level.sets.map((set, i) => renderSet(type.id, level.id, set, i))}
                </View>
              </View>
            ))}
          </View>
        ))}

        {chapter.types.length === 0 && <Text style={styles.empty}>No practice sets in this chapter</Text>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 48 },
  header: { marginBottom: 14 },
  chapterTitle: { fontSize: 20, fontWeight: '700', color: '#111827', lineHeight: 27 },
  chapterSub: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  tipBox: { flexDirection: 'row', gap: 8, backgroundColor: '#fffbeb', borderRadius: 10, padding: 10, marginTop: 12, alignItems: 'flex-start' },
  tipText: { flex: 1, fontSize: 12, color: '#92400e', lineHeight: 17 },
  typeCard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e5e7eb', padding: 14, marginBottom: 12 },
  typeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  typeName: { flex: 1, fontSize: 16, fontWeight: '700', color: '#111827', lineHeight: 22, marginRight: 8 },
  typeCount: { fontSize: 12, fontWeight: '600', color: '#6b7280' },
  group: { marginTop: 12 },
  groupLabel: { fontSize: 12, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },
  setsList: { gap: 6 },
  setRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, backgroundColor: '#f8fafc', borderRadius: 10 },
  setIcon: { width: 26, height: 26, borderRadius: 8, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  setInfo: { flex: 1 },
  setName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  setMeta: { fontSize: 11, color: '#6b7280', marginTop: 1 },
  tierBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginRight: 4 },
  tierText: { fontSize: 10, fontWeight: '700' },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});
