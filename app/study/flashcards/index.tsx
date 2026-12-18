import React, { useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { DATA, getChapterQuestionCount, getTopicQuestionCount } from '../../../lib/data';
import { useAppStore } from '../../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { formatNumber } from '../../../lib/utils';

export default function FlashcardsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const rows = useMemo(
    () =>
      DATA.bank.topics
        .filter(t => activeExam !== 'rrb_ntpc_sm' || t.id !== 'english')
        .map(topic => ({
          topic,
          questionCount: getTopicQuestionCount(topic),
          chapterCount: topic.chapters.filter(c => getChapterQuestionCount(c) > 0).length,
        })),
    [activeExam]
  );

  return (
    <FlatList
      style={styles.container}
      data={rows}
      keyExtractor={item => item.topic.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <Text style={styles.summary}>
          Flip a card, recall the answer, then tap to check yourself. Every question in the bank is a flashcard.
        </Text>
      }
      renderItem={({ item }) => {
        const name = item.topic.name;
        const accent = item.topic.grad?.[0] ?? '#dc2626';
        return (
          <TouchableOpacity
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: '/study/flashcards/[topicId]',
                params: { topicId: item.topic.id },
              })
            }
            activeOpacity={0.8}
          >
            <View style={[styles.cardLeft, { backgroundColor: `${accent}18` }]}>
              <Ionicons name="layers" size={24} color={accent} />
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.cardTitle}>{name}</Text>
              <Text style={styles.cardSub}>
                {item.chapterCount} Chapters · {formatNumber(item.questionCount)} Cards
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
          </TouchableOpacity>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No flashcards available</Text>}
    />
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  summary: { fontSize: 13, color: t.textSub, lineHeight: 19, marginBottom: 14 },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  cardLeft: { width: 44, height: 44, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 3 },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
});
