import React, { useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { getQuestionsByQids, type ResolvedQuestion } from '../../../lib/data';

interface BookmarkRow {
  /** Canonical stable bank qid. */
  qid: string;
  /** Key currently stored in the bookmarks array (canonical after migration). */
  storedQid: string;
  topicName: string;
  chapterName: string;
  questionText: string;
  answerText: string;
}

export default function BookmarksScreen() {
  const bookmarks = useAppStore(s => s.bookmarks);
  const removeBookmark = useAppStore(s => s.removeBookmark);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const rows = useMemo<BookmarkRow[]>(() => {
    const out: BookmarkRow[] = [];
    const resolvedMap = getQuestionsByQids(bookmarks);
    for (const qid of bookmarks) {
      const resolved = resolvedMap.get(qid);
      if (!resolved) continue;
      out.push({
        qid: resolved.qid,
        storedQid: qid,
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
    const resolvedMap = getQuestionsByQids(unique);
    const resolved: { qid: string; res: ResolvedQuestion }[] = [];
    for (const qid of unique) {
      const res = resolvedMap.get(qid);
      if (res) resolved.push({ qid: res.qid, res });
    }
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
        keyExtractor={item => item.storedQid}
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
              onPress={() => removeBookmark(item.storedQid)}
              accessibilityLabel="Remove bookmark"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="trash-outline" size={20} color={theme.danger} />
            </TouchableOpacity>
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="bookmark-outline" size={48} color={theme.textMuted} />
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

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  header: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  title: { fontSize: 22, fontWeight: '700' as const, color: t.text },
  subtitle: { fontSize: 13, color: t.textSub, marginTop: 4 },
  practiceAllBtn: { marginHorizontal: 16, marginBottom: 6, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.primary, paddingVertical: 13, borderRadius: 12 },
  practiceAllText: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
  listContent: { padding: 16, paddingBottom: 40 },
  card: { flexDirection: 'row' as const, alignItems: 'stretch' as const, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, overflow: 'hidden' as const },
  cardMain: { flex: 1, padding: 14 },
  metaRow: { marginBottom: 6 },
  topic: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  chapter: { fontSize: 12, color: t.textSub, marginTop: 1 },
  question: { fontSize: 14, color: t.text, lineHeight: 20 },
  answer: { fontSize: 12, color: t.success, marginTop: 6, fontWeight: '600' as const },
  practiceHint: { fontSize: 11, fontWeight: '600' as const, color: t.primary, marginTop: 8 },
  removeBtn: { width: 46, alignItems: 'center' as const, justifyContent: 'center' as const, borderLeftWidth: 1, borderLeftColor: t.borderSubtle, backgroundColor: t.dangerSoft },
  separator: { height: 10 },
  emptyState: { alignItems: 'center' as const, padding: 40 },
  emptyText: { fontSize: 18, fontWeight: '600' as const, color: t.text, marginTop: 12 },
  emptySub: { fontSize: 13, color: t.textSub, marginTop: 4, textAlign: 'center' as const, lineHeight: 19 },
});
