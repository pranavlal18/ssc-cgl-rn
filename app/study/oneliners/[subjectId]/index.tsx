import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { getOnelinerSubject } from '@/lib/data';
import { formatNumber, param } from '@/lib/utils';

export default function OneLinersSubjectScreen() {
  const params = useLocalSearchParams<{ subjectId?: string }>();
  const subjectId = param(params.subjectId);
  const router = useRouter();
  const subject = getOnelinerSubject(subjectId);

  if (!subject) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'One-Liners' }} />
        <Text style={styles.error}>Subject not found</Text>
      </View>
    );
  }

  const totalItems = subject.chapters.reduce((sum, ch) => sum + ch.items.length, 0);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: subject.title }} />
      <FlatList
        data={subject.chapters}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.subjectTitle}>{subject.title}</Text>
            <Text style={styles.subjectSub}>
              {subject.chapters.length} Chapters · {formatNumber(totalItems)} One-Liners
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.chapterCard}
            onPress={() =>
              router.push({
                pathname: '/study/oneliners/[subjectId]/[chapterId]',
                params: { subjectId, chapterId: item.id },
              })
            }
            activeOpacity={0.8}
          >
            <View style={styles.chapterLeft}>
              <Ionicons name="document-text" size={22} color="#059669" />
            </View>
            <View style={styles.chapterCenter}>
              <Text style={styles.chapterTitle}>{item.title}</Text>
              <Text style={styles.chapterSub}>{formatNumber(item.items.length)} One-Liners</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No chapters</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  header: { paddingBottom: 14 },
  subjectTitle: { fontSize: 20, fontWeight: '700', color: '#111827' },
  subjectSub: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  chapterCard: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  chapterLeft: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#ecfdf5', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  chapterCenter: { flex: 1 },
  chapterTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  chapterSub: { fontSize: 12, color: '#6b7280', marginTop: 3 },
  separator: { height: 8 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});
