import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../../store/useAppStore';
import { DATA } from '../../lib/data';
import { getTopicSetCount } from '../../lib/mechanics';
import { formatNumber } from '../../lib/utils';
import { useRouter } from 'expo-router';

export default function TopicsScreen() {
  const { language } = useAppStore();
  const router = useRouter();

  return (
    <FlatList
      data={DATA.bank.topics}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.content}
      renderItem={({ item }) => {
        const setCount = getTopicSetCount([item]);
        const chapterCount = item.chapters.length;
        const name = language === 'hi' && item.nameHi ? item.nameHi : item.name;

        return (
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push(`/topics/${item.id}`)}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="book" size={28} color="#2563eb" />
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.cardTitle}>{name}</Text>
              <Text style={styles.cardSub}>
                {chapterCount} Chapters · {formatNumber(setCount)} Sets
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
          </TouchableOpacity>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No topics available</Text>}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 100 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardLeft: { marginRight: 16 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  separator: { height: 1, backgroundColor: '#f3f4f6', marginLeft: 60 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
});