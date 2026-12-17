import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '../../../store/useAppStore';
import { getTopic } from '../../../lib/data';
import { buildSets } from '../../../lib/mechanics';
import { formatNumber, param } from '../../../lib/utils';

export default function TopicDetailScreen() {
  const params = useLocalSearchParams<{ topicId?: string }>();
  const topicId = param(params.topicId);
  const language = useAppStore(s => s.language);
  const router = useRouter();

  const topic = getTopic(topicId);
  const rows = useMemo(() => {
    if (!topic) return [];
    return topic.chapters.map(ch => ({
      chapter: ch,
      setCount: buildSets(ch.questions).length,
      questionCount: ch.questions.length,
    }));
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
      <Stack.Screen options={{ title: language === 'hi' && topic.nameHi ? topic.nameHi : topic.name }} />
      <FlatList
        data={rows}
        keyExtractor={item => item.chapter.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>
              {language === 'hi' && topic.nameHi ? topic.nameHi : topic.name}
            </Text>
            <Text style={styles.summarySub}>
              {rows.length} Chapters · {formatNumber(totalQuestions)} Questions
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const name =
            language === 'hi' && item.chapter.nameHi ? item.chapter.nameHi : item.chapter.name;
          return (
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
                <Ionicons name="document-text" size={24} color="#059669" />
              </View>
              <View style={styles.cardCenter}>
                <Text style={styles.cardTitle}>{name}</Text>
                <Text style={styles.cardSub}>
                  {formatNumber(item.questionCount)} Questions · {formatNumber(item.setCount)} Sets
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No chapters</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  summary: { marginBottom: 14 },
  summaryTitle: { fontSize: 20, fontWeight: '700', color: '#111827' },
  summarySub: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardLeft: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#ecfdf5', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 12, color: '#6b7280', marginTop: 3 },
  separator: { height: 8 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});
