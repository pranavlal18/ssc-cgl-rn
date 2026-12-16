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
import { getTopic, getChapter, getQuestions } from '../../../lib/data';
import { buildSets } from '../../../lib/mechanics';

export default function BookmarksScreen() {
  const { bookmarks, language } = useAppStore();
  const router = useRouter();

  // Bookmarks are stored as flat array of question IDs (topic-chapter-set-index)
  // We need to resolve them to show context
  const bookmarkItems = useMemo(() => {
    return bookmarks.map((qid, index) => {
      // qid format: "topicId-chapterId-setIndex-questionIndex"
      const parts = String(qid).split('-');
      if (parts.length >= 4) {
        const topicId = parts[0];
        const chapterId = parts[1];
        const setIndex = parseInt(parts[2]);
        const qIndex = parseInt(parts[3]);
        const topic = getTopic(topicId);
        const chapter = topic?.chapters.find(c => c.id === chapterId);
        const questions = chapter?.questions ?? [];
        const sets = buildSets(questions);
        const question = sets[setIndex]?.[qIndex] ? questions[sets[setIndex][qIndex]] : null;
        return { qid, topic, chapter, question, setIndex, qIndex };
      }
      return null;
    }).filter(Boolean);
  }, [bookmarks, language]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Bookmarks</Text>
        <Text style={styles.subtitle}>{bookmarkItems.length} saved questions</Text>
      </View>

      {bookmarkItems.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="bookmark" size={48} color="#9ca3af" />
          <Text style={styles.emptyText}>No bookmarks yet</Text>
          <Text style={styles.emptySub}>Tap the bookmark icon while practicing to save questions</Text>
        </View>
      ) : (
        <FlatList
          data={bookmarkItems}
          keyExtractor={(item, i) => String(item?.qid ?? i)}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            if (!item) return null;
            return (
              <TouchableOpacity
                style={styles.bookmarkCard}
                onPress={() => router.push(`/quiz/${item.topic!.id}/${item.chapter!.id}/${item.setIndex}`)}
              >
                <View style={styles.bookmarkLeft}>
                  <Ionicons name="bookmark" size={24} color="#2563eb" />
                </View>
                <View style={styles.bookmarkCenter}>
                  <View style={styles.bookmarkMeta}>
                    <Text style={styles.bookmarkTopic}>{item.topic?.name ?? ''}</Text>
                    <Text style={styles.bookmarkChapter}>{item.chapter?.name ?? ''}</Text>
                  </View>
                  {item.question && (
                    <Text style={styles.bookmarkQuestion}>{item.question.q.slice(0, 80)}...</Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={(e) => { e.stopPropagation(); useAppStore.getState().toggleBookmark(item.qid); }}
                >
                  <Ionicons name="trash" size={20} color="#ef4444" />
                </TouchableOpacity>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={<Text style={styles.emptyText}>No bookmarks</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { padding: 20, paddingBottom: 12 },
  title: { fontSize: 24, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#111827', marginTop: 16 },
  emptySub: { fontSize: 14, color: '#6b7280', marginTop: 4, textAlign: 'center' },
  listContent: { padding: 16, paddingBottom: 100 },
  bookmarkCard: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 12 },
  bookmarkLeft: { marginRight: 12 },
  bookmarkCenter: { flex: 1 },
  bookmarkMeta: { marginBottom: 8 },
  bookmarkTopic: { fontSize: 13, fontWeight: '600', color: '#2563eb' },
  bookmarkChapter: { fontSize: 12, color: '#6b7280', marginTop: 1 },
  bookmarkQuestion: { fontSize: 13, color: '#4b5563', lineHeight: 19, fontStyle: 'italic' },
  removeBtn: { padding: 4 },
});