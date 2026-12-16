import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '../../../store/useAppStore';
import { getTopic, getChapterSetCount } from '../../../lib/data';
import { buildSets } from '../../../lib/mechanics';
import { formatNumber } from '../../../lib/utils';

export default function TopicDetailScreen() {
  const { topicId } = useLocalSearchParams<{ topicId: string }>();
  const { language } = useAppStore();
  const router = useRouter();

  const topic = getTopic(topicId!);
  if (!topic) return <View style={styles.container}><Text>Topic not found</Text></View>;

  return (
    <FlatList
      data={topic.chapters}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.content}
      renderItem={({ item }) => {
        const setCount = buildSets(item.questions).length;
        const name = language === 'hi' && item.nameHi ? item.nameHi : item.name;

        return (
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push(`/chapter/${topicId}/${item.id}`)}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="document-text" size={28} color="#059669" />
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.cardTitle}>{name}</Text>
              <Text style={styles.cardSub}>
                {item.questions.length} Questions · {formatNumber(setCount)} Sets
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
          </TouchableOpacity>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No chapters</Text>}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 100 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardLeft: { marginRight: 16 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  separator: { height: 1, backgroundColor: '#f3f4f6', marginLeft: 60 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
});