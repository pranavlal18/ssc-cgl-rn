import React, { useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { useAppStore } from '../../store/useAppStore';
import { DATA, getChapterQuestionCount, getTopicQuestionCount, Topic } from '../../lib/data';
import { estimateSetCount } from '../../lib/mechanics';
import { formatNumber } from '../../lib/utils';

function topicSetCount(topic: Topic): number {
  let count = 0;
  for (const ch of topic.chapters) count += estimateSetCount(getChapterQuestionCount(ch));
  return count;
}

export default function TopicsScreen() {
  const router = useRouter();
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const visibleTopics = useMemo(
    () =>
      activeExam === 'rrb_ntpc_sm'
        ? DATA.bank.topics.filter(t => t.id !== 'english')
        : DATA.bank.topics,
    [activeExam]
  );

  const totals = useMemo(() => {
    let chapters = 0;
    let questions = 0;
    for (const t of visibleTopics) {
      chapters += t.chapters.length;
      questions += getTopicQuestionCount(t);
    }
    return { chapters, questions };
  }, [visibleTopics]);

  return (
    <FlatList
      style={styles.list}
      data={visibleTopics}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <Text style={styles.summary}>
          {visibleTopics.length} topics · {formatNumber(totals.chapters)} chapters · {formatNumber(totals.questions)} questions
        </Text>
      }
      renderItem={({ item }) => {
        const setCount = topicSetCount(item);
        const questionCount = getTopicQuestionCount(item);
        const accent = item.grad?.[0] ?? '#2563eb';
        return (
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push({ pathname: '/topics/[topicId]', params: { topicId: item.id } })}
            activeOpacity={0.8}
          >
            <View style={[styles.cardIcon, { backgroundColor: `${accent}1a` }]}>
              <Ionicons name="book" size={24} color={accent} />
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.cardSub}>
                {item.chapters.length} Chapters · {formatNumber(questionCount)} Questions · {formatNumber(setCount)} Sets
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
          </TouchableOpacity>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No topics available</Text>}
    />
  );
}

const createStyles = (t: AppTheme) => ({
  list: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  summary: { fontSize: 13, color: t.textSub, marginBottom: 12, fontWeight: '500' as const },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  cardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 14 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600' as const, color: t.text },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 3, lineHeight: 17 },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
});
