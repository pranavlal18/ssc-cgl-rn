import React, { useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { getChapter, getTopic } from '@/lib/data';
import { buildChapterSetKeys } from '@/lib/practiceSets';
import { formatNumber, param } from '@/lib/utils';

export default function ChapterDetailScreen() {
  const params = useLocalSearchParams<{ topicId?: string; chapterId?: string }>();
  const topicId = param(params.topicId);
  const chapterId = param(params.chapterId);
  const router = useRouter();
  const completedSets = useAppStore(s => s.completedSets);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const chapter = getChapter(topicId, chapterId);
  const topic = getTopic(topicId);
  const sets = useMemo(
    () => (chapter ? buildChapterSetKeys(`${topicId}|${chapterId}`, chapter.questions) : []),
    [chapter, topicId, chapterId]
  );

  if (!chapter) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Chapter' }} />
        <Text style={styles.error}>Chapter not found</Text>
      </View>
    );
  }

  const chapterName = chapter.name;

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
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.chapterTitle}>{chapterName}</Text>
            <Text style={styles.chapterSub}>
              {topic ? `${topic.name} · ` : ''}
              {formatNumber(chapter.questions.length)} Questions · {sets.length} Sets
            </Text>
            <View style={styles.tipBox}>
              <Ionicons name="information-circle" size={16} color={theme.primaryText} />
              <Text style={styles.tipText}>
                Points: +10 per correct answer, −3 per wrong, plus streak, completion and accuracy bonuses. Rewards are paid once per set.
              </Text>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const done = !!completedSets[item.key];
          const isPassageSet =
            item.indices.length > 0 &&
            item.indices.every(i => chapter.questions[i]?.passageGroup != null);
          const hasPassage = item.indices.some(i => !!chapter.questions[i]?.passage);
          return (
            <TouchableOpacity
              style={styles.setCard}
              onPress={() => openSet(item.index)}
              activeOpacity={0.8}
            >
              <View style={[styles.setNumber, done && styles.setNumberDone]}>
                {done ? (
                  <Ionicons name="checkmark" size={20} color="#fff" />
                ) : (
                  <Text style={styles.setNumberText}>{item.index + 1}</Text>
                )}
              </View>
              <View style={styles.setInfo}>
                <Text style={styles.setTitle}>Set {item.index + 1}</Text>
                <Text style={styles.setQuestions}>
                  {item.indices.length} Questions
                  {hasPassage
                    ? isPassageSet
                      ? ' · Passage set'
                      : ' · Includes passage'
                    : ''}
                </Text>
                <Text style={[styles.setReward, done && styles.setRewardDone]}>
                  {done ? 'Completed ✓ · Retake gives no points' : 'Earn points · Rewards paid once'}
                </Text>
              </View>
              <Ionicons name="play-circle" size={30} color={theme.primary} />
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No questions in this chapter</Text>}
      />
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  header: { marginBottom: 14 },
  chapterTitle: { fontSize: 20, fontWeight: '700' as const, color: t.text, lineHeight: 27 },
  chapterSub: { fontSize: 13, color: t.textSub, marginTop: 4 },
  tipBox: { flexDirection: 'row' as const, gap: 8, backgroundColor: t.primarySoft, borderRadius: 10, padding: 10, marginTop: 12, alignItems: 'flex-start' as const },
  tipText: { flex: 1, fontSize: 12, color: t.primaryText, lineHeight: 17 },
  setCard: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  setNumber: { width: 40, height: 40, borderRadius: 12, backgroundColor: t.primarySoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  setNumberDone: { backgroundColor: t.success },
  setNumberText: { fontSize: 16, fontWeight: '700' as const, color: t.primary },
  setInfo: { flex: 1, marginRight: 8 },
  setTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text },
  setQuestions: { fontSize: 12, color: t.textSub, marginTop: 2 },
  setReward: { fontSize: 12, color: t.success, marginTop: 3, fontWeight: '600' as const },
  setRewardDone: { color: t.textMuted },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
  error: { textAlign: 'center' as const, marginTop: 40, color: t.danger },
});
