import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../../store/useAppStore';
import { DATA, getTopicQuestionCount } from '../../../lib/data';
import { formatNumber } from '../../../lib/utils';

export default function FlashcardsScreen() {
  const router = useRouter();
  const language = useAppStore(s => s.language);

  const rows = useMemo(
    () =>
      DATA.bank.topics.map(topic => ({
        topic,
        questionCount: getTopicQuestionCount(topic),
        chapterCount: topic.chapters.filter(c => c.questions.length > 0).length,
      })),
    []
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
        const name =
          language === 'hi' && item.topic.nameHi ? item.topic.nameHi : item.topic.name;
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
            <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
          </TouchableOpacity>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No flashcards available</Text>}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  summary: { fontSize: 13, color: '#6b7280', lineHeight: 19, marginBottom: 14 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardLeft: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 12, color: '#6b7280', marginTop: 3 },
  separator: { height: 8 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
});
