import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { getOnelinerChapter, getOnelinerSubject } from '@/lib/data';
import { formatNumber, param } from '@/lib/utils';

export default function OneLinerReaderScreen() {
  const params = useLocalSearchParams<{ subjectId?: string; chapterId?: string }>();
  const subjectId = param(params.subjectId);
  const chapterId = param(params.chapterId);
  const subject = getOnelinerSubject(subjectId);
  const chapter = getOnelinerChapter(subjectId, chapterId);

  if (!subject || !chapter) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'One-Liners' }} />
        <Text style={styles.error}>Chapter not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: chapter.title }} />
      <FlatList
        data={chapter.items}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.chapterTitle}>{chapter.title}</Text>
            <Text style={styles.chapterSub}>
              {subject.title} · {formatNumber(chapter.items.length)} one-liners
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={styles.itemRow}>
            <View style={styles.numBadge}>
              <Text style={styles.numText}>{index + 1}</Text>
            </View>
            <View style={styles.itemBody}>
              <Text style={styles.question}>{item[0]}</Text>
              <View style={styles.answerRow}>
                <View style={styles.answerBar} />
                <Text style={styles.answer}>{item[1]}</Text>
              </View>
            </View>
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No one-liners in this chapter</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  header: { paddingBottom: 14 },
  chapterTitle: { fontSize: 20, fontWeight: '700', color: '#111827' },
  chapterSub: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', padding: 12 },
  numBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#ecfdf5', alignItems: 'center', justifyContent: 'center', marginRight: 10, marginTop: 1 },
  numText: { fontSize: 11, fontWeight: '700', color: '#059669' },
  itemBody: { flex: 1 },
  question: { fontSize: 14, fontWeight: '600', color: '#111827', lineHeight: 20 },
  answerRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 6 },
  answerBar: { width: 3, borderRadius: 2, backgroundColor: '#059669', marginRight: 8, alignSelf: 'stretch' },
  answer: { flex: 1, fontSize: 13, color: '#065f46', lineHeight: 19 },
  separator: { height: 8 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});
