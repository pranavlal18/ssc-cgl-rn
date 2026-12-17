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
import { useAppStore } from '../../store/useAppStore';
import { DATA, getTopicQuestionCount, Topic } from '../../lib/data';
import { buildSets } from '../../lib/mechanics';
import { formatNumber } from '../../lib/utils';

function topicSetCount(topic: Topic): number {
  let count = 0;
  for (const ch of topic.chapters) count += buildSets(ch.questions).length;
  return count;
}

export default function TopicsScreen() {
  const language = useAppStore(s => s.language);
  const router = useRouter();

  const totals = useMemo(() => {
    let chapters = 0;
    let questions = 0;
    for (const t of DATA.bank.topics) {
      chapters += t.chapters.length;
      questions += getTopicQuestionCount(t);
    }
    return { chapters, questions };
  }, []);

  return (
    <FlatList
      data={DATA.bank.topics}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <Text style={styles.summary}>
          {DATA.bank.topics.length} topics · {formatNumber(totals.chapters)} chapters · {formatNumber(totals.questions)} questions
        </Text>
      }
      renderItem={({ item }) => {
        const setCount = topicSetCount(item);
        const questionCount = getTopicQuestionCount(item);
        const name = language === 'hi' && item.nameHi ? item.nameHi : item.name;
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
              <Text style={styles.cardTitle}>{name}</Text>
              <Text style={styles.cardSub}>
                {item.chapters.length} Chapters · {formatNumber(questionCount)} Questions · {formatNumber(setCount)} Sets
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
          </TouchableOpacity>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No topics available</Text>}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  summary: { fontSize: 13, color: '#6b7280', marginBottom: 12, fontWeight: '500' },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 12, color: '#6b7280', marginTop: 3, lineHeight: 17 },
  separator: { height: 8 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
});
