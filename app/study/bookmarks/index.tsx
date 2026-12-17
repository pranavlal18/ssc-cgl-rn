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
import { getQuestionByQid } from '../../../lib/data';

interface BookmarkRow {
  qid: string;
  topicName: string;
  chapterName: string;
  questionText: string;
  answerText: string;
}

export default function BookmarksScreen() {
  const bookmarks = useAppStore(s => s.bookmarks);
  const removeBookmark = useAppStore(s => s.removeBookmark);
  const router = useRouter();

  const rows = useMemo<BookmarkRow[]>(() => {
    const out: BookmarkRow[] = [];
    for (const qid of bookmarks) {
      const resolved = getQuestionByQid(qid);
      if (!resolved) continue;
      out.push({
        qid,
        topicName: resolved.topic.name,
        chapterName: resolved.chapter.name,
        questionText: resolved.question.q,
        answerText: resolved.question.options[resolved.question.answer] ?? '',
      });
    }
    return out;
  }, [bookmarks]);

  const openQuiz = (qids: string[]) => {
    if (qids.length === 0) return;
    const unique = Array.from(new Set(qids));
    const resolved = unique
      .map(qid => ({ qid, res: getQuestionByQid(qid) }))
      .filter(
        (x): x is { qid: string; res: NonNullable<ReturnType<typeof getQuestionByQid>> } =>
          x.res !== null
      );
    if (resolved.length === 0) return;
    useAppStore.getState().startCustomQuiz({
      mode: 'bookmarks',
      label: 'Bookmarked Questions',
      questions: resolved.map(r => r.res.question),
      qids: resolved.map(r => r.qid),
      timeLimitSec: null,
    });
    router.push('/quiz/custom');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Bookmarks</Text>
        <Text style={styles.subtitle}>
          {rows.length} saved {rows.length === 1 ? 'question' : 'questions'}
        </Text>
      </View>

      {rows.length > 0 && (
        <TouchableOpacity
          style={styles.practiceAllBtn}
          onPress={() => openQuiz(rows.map(r => r.qid))}
          activeOpacity={0.85}
        >
          <Ionicons name="play-circle" size={20} color="#fff" />
          <Text style={styles.practiceAllText}>Practice All ({rows.length})</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={rows}
        keyExtractor={item => item.qid}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.cardMain}
              onPress={() => openQuiz([item.qid])}
              activeOpacity={0.8}
            >
              <View style={styles.metaRow}>
                <Text style={styles.topic}>{item.topicName}</Text>
                <Text style={styles.chapter} numberOfLines={1}>{item.chapterName}</Text>
              </View>
              <Text style={styles.question} numberOfLines={3}>{item.questionText}</Text>
              <Text style={styles.answer} numberOfLines={1}>Answer: {item.answerText}</Text>
              <Text style={styles.practiceHint}>Tap to practice this question</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.removeBtn}
              onPress={() => removeBookmark(item.qid)}
              accessibilityLabel="Remove bookmark"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="trash-outline" size={20} color="#dc2626" />
            </TouchableOpacity>
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="bookmark-outline" size={48} color="#9ca3af" />
            <Text style={styles.emptyText}>No bookmarks yet</Text>
            <Text style={styles.emptySub}>
              Tap the Bookmark button on any practice question to save it here for later revision.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  title: { fontSize: 22, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  practiceAllBtn: { marginHorizontal: 16, marginBottom: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2563eb', paddingVertical: 13, borderRadius: 12 },
  practiceAllText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  listContent: { padding: 16, paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'stretch', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', overflow: 'hidden' },
  cardMain: { flex: 1, padding: 14 },
  metaRow: { marginBottom: 6 },
  topic: { fontSize: 13, fontWeight: '700', color: '#2563eb' },
  chapter: { fontSize: 12, color: '#6b7280', marginTop: 1 },
  question: { fontSize: 14, color: '#1f2937', lineHeight: 20 },
  answer: { fontSize: 12, color: '#065f46', marginTop: 6, fontWeight: '600' },
  practiceHint: { fontSize: 11, fontWeight: '600', color: '#2563eb', marginTop: 8 },
  removeBtn: { width: 46, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: '#f3f4f6', backgroundColor: '#fffafa' },
  separator: { height: 10 },
  emptyState: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#111827', marginTop: 12 },
  emptySub: { fontSize: 13, color: '#6b7280', marginTop: 4, textAlign: 'center', lineHeight: 19 },
});
