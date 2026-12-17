import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore, setKeyFor } from '@/store/useAppStore';
import { getChapter, getTopic } from '@/lib/data';
import { buildSets } from '@/lib/mechanics';
import { formatNumber, param } from '@/lib/utils';

export default function ChapterDetailScreen() {
  const params = useLocalSearchParams<{ topicId?: string; chapterId?: string }>();
  const topicId = param(params.topicId);
  const chapterId = param(params.chapterId);
  const router = useRouter();
  const language = useAppStore(s => s.language);
  const completedSets = useAppStore(s => s.completedSets);

  const chapter = getChapter(topicId, chapterId);
  const topic = getTopic(topicId);
  const sets = useMemo(() => (chapter ? buildSets(chapter.questions) : []), [chapter]);

  if (!chapter) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Chapter' }} />
        <Text style={styles.error}>Chapter not found</Text>
      </View>
    );
  }

  const chapterName = language === 'hi' && chapter.nameHi ? chapter.nameHi : chapter.name;

  const openSet = (setIndex: number) => {
    const started = useAppStore.getState().startQuiz(topicId, chapterId, setIndex);
    if (!started) {
      Alert.alert('Unable to start', 'This practice set could not be loaded.');
      return;
    }
    router.push({
      pathname: '/quiz/[topicId]/[chapterId]/[setIndex]',
      params: { topicId, chapterId, setIndex: String(setIndex) },
    });
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: chapterName }} />
      <FlatList
        data={sets}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.chapterTitle}>{chapterName}</Text>
            <Text style={styles.chapterSub}>
              {topic ? `${topic.name} · ` : ''}
              {formatNumber(chapter.questions.length)} Questions · {sets.length} Sets
            </Text>
            <View style={styles.tipBox}>
              <Ionicons name="information-circle" size={16} color="#1e3a8a" />
              <Text style={styles.tipText}>
                Coins: +10 per correct answer, −3 per wrong, plus streak, completion and accuracy bonuses. Rewards are paid once per set.
              </Text>
            </View>
          </View>
        }
        renderItem={({ item, index }) => {
          const done = !!completedSets[setKeyFor(topicId, chapterId, index)];
          const isPassageSet =
            item.length > 0 && item.every(i => chapter.questions[i]?.passageGroup != null);
          const hasPassage = item.some(i => !!chapter.questions[i]?.passage);
          return (
            <TouchableOpacity
              style={styles.setCard}
              onPress={() => openSet(index)}
              activeOpacity={0.8}
            >
              <View style={[styles.setNumber, done && styles.setNumberDone]}>
                {done ? (
                  <Ionicons name="checkmark" size={20} color="#fff" />
                ) : (
                  <Text style={styles.setNumberText}>{index + 1}</Text>
                )}
              </View>
              <View style={styles.setInfo}>
                <Text style={styles.setTitle}>Set {index + 1}</Text>
                <Text style={styles.setQuestions}>
                  {item.length} Questions
                  {hasPassage
                    ? isPassageSet
                      ? ' · Passage set'
                      : ' · Includes passage'
                    : ''}
                </Text>
                <Text style={[styles.setReward, done && styles.setRewardDone]}>
                  {done ? 'Completed ✓ · Retake gives no coins' : 'Earn coins · Rewards paid once'}
                </Text>
              </View>
              <Ionicons name="play-circle" size={30} color="#2563eb" />
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No questions in this chapter</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  header: { marginBottom: 14 },
  chapterTitle: { fontSize: 20, fontWeight: '700', color: '#111827', lineHeight: 27 },
  chapterSub: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  tipBox: { flexDirection: 'row', gap: 8, backgroundColor: '#eff6ff', borderRadius: 10, padding: 10, marginTop: 12, alignItems: 'flex-start' },
  tipText: { flex: 1, fontSize: 12, color: '#1e3a8a', lineHeight: 17 },
  setCard: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  setNumber: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  setNumberDone: { backgroundColor: '#059669' },
  setNumberText: { fontSize: 16, fontWeight: '700', color: '#2563eb' },
  setInfo: { flex: 1, marginRight: 8 },
  setTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  setQuestions: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  setReward: { fontSize: 12, color: '#059669', marginTop: 3, fontWeight: '600' },
  setRewardDone: { color: '#9ca3af' },
  separator: { height: 8 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});
