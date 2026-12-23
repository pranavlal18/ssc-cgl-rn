import React, { useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { getChapterQuestionCount, getTopic } from '../../../lib/data';
import { estimateSetCount } from '../../../lib/mechanics';
import { groupSetIndices } from '../../../lib/practiceSets';
import { formatNumber, param } from '../../../lib/utils';

export default function TopicDetailScreen() {
  const params = useLocalSearchParams<{ topicId?: string }>();
  const topicId = param(params.topicId);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const topic = getTopic(topicId);
  const rows = useMemo(() => {
    if (!topic) return [];
    return topic.chapters.map(ch => {
      const count = getChapterQuestionCount(ch);
      return {
        chapter: ch,
        setCount: topic.id === 'english' ? groupSetIndices(ch.questions).length : estimateSetCount(count),
        questionCount: count,
      };
    });
  }, [topic]);

  if (!topic) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Topic' }} />
        <Text style={styles.error}>Topic not found</Text>
      </View>
    );
  }

  const totalQuestions = rows.reduce((sum, r) => sum + r.questionCount, 0);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: topic.name }} />
      <FlatList
        data={rows}
        keyExtractor={item => item.chapter.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>{topic.name}</Text>
            <Text style={styles.summarySub}>
              {rows.length} Chapters · {formatNumber(totalQuestions)} Questions
            </Text>
          </View>
        }
        renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() =>
                router.push({
                  pathname: '/chapter/[topicId]/[chapterId]',
                  params: { topicId, chapterId: item.chapter.id },
                })
              }
              activeOpacity={0.8}
            >
              <View style={styles.cardLeft}>
                <Ionicons name="document-text" size={24} color={theme.success} />
              </View>
              <View style={styles.cardCenter}>
                <Text style={styles.cardTitle}>{item.chapter.name}</Text>
                <Text style={styles.cardSub}>
                  {formatNumber(item.questionCount)} Questions · {formatNumber(item.setCount)} Sets
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
            </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No chapters</Text>}
      />
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  summary: { marginBottom: 14 },
  summaryTitle: { fontSize: 20, fontWeight: '700' as const, color: t.text },
  summarySub: { fontSize: 13, color: t.textSub, marginTop: 4 },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  cardLeft: { width: 40, height: 40, borderRadius: 10, backgroundColor: t.successSoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 3 },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
  error: { textAlign: 'center' as const, marginTop: 40, color: t.danger },
});
