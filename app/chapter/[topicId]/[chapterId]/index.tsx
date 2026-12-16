import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { getChapter, getQuestions } from '@/lib/data';
import { buildSets } from '@/lib/mechanics';
import { formatNumber } from '@/lib/utils';

export default function ChapterDetailScreen() {
  const { topicId, chapterId } = useLocalSearchParams<{ topicId: string; chapterId: string }>();
  const router = useRouter();

  const chapter = getChapter(topicId!, chapterId!);
  if (!chapter) return <View style={styles.container}><Text style={styles.error}>Chapter not found</Text></View>;

  const questions = chapter.questions;
  const sets = useMemo(() => buildSets(questions), [questions]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.chapterTitle}>{chapter.name}</Text>
        <Text style={styles.chapterSub}>
          {questions.length} Questions · {sets.length} Sets
        </Text>
      </View>

      <FlatList
        data={sets}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.content}
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={styles.setCard}
            onPress={() => router.push(`/quiz/${topicId}/${chapterId}/${index}`)}
          >
            <View style={styles.setNumber}>
              <Text style={styles.setNumberText}>Set {index + 1}</Text>
            </View>
            <View style={styles.setInfo}>
              <Text style={styles.setQuestions}>{item.length} Questions</Text>
              <Text style={styles.setCoins}>
                <Ionicons name="cash" size={14} color="#059669" />
                +{item.length <= 10 ? 10 : 20} Coins
              </Text>
            </View>
            <Ionicons name="play-circle" size={28} color="#2563eb" />
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { padding: 20, paddingBottom: 12 },
  chapterTitle: { fontSize: 22, fontWeight: '700', color: '#111827' },
  chapterSub: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  content: { paddingHorizontal: 16, paddingBottom: 100 },
  setCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  setNumber: { width: 70, alignItems: 'center' },
  setNumberText: { fontSize: 16, fontWeight: '700', color: '#2563eb' },
  setInfo: { flex: 1 },
  setQuestions: { fontSize: 14, fontWeight: '600', color: '#111827' },
  setCoins: { fontSize: 13, color: '#059669', marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  separator: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 16 },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});