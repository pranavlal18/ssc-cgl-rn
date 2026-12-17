import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../../store/useAppStore';
import { getQuestionByQid } from '../../../lib/data';

interface MistakeRow {
  qid: string;
  count: number;
  lastWrong: number;
  topicId: string;
  topicName: string;
  chapterName: string;
  questionText: string;
  passage: string | null;
}

export default function MistakesScreen() {
  const mistakes = useAppStore(s => s.mistakes);
  const language = useAppStore(s => s.language);
  const router = useRouter();
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);

  const rows = useMemo<MistakeRow[]>(() => {
    const out: MistakeRow[] = [];
    for (const [qid, entry] of Object.entries(mistakes)) {
      const resolved = getQuestionByQid(qid);
      if (!resolved) continue;
      const { question, topic, chapter } = resolved;
      out.push({
        qid,
        count: entry.count,
        lastWrong: entry.lastWrong,
        topicId: topic.id,
        topicName: language === 'hi' && topic.nameHi ? topic.nameHi : topic.name,
        chapterName: language === 'hi' && chapter.nameHi ? chapter.nameHi : chapter.name,
        questionText: question.q,
        passage: question.passage ?? null,
      });
    }
    out.sort((a, b) => b.lastWrong - a.lastWrong);
    return out;
  }, [mistakes, language]);

  const totalErrors = rows.reduce((sum, r) => sum + r.count, 0);

  const topicFilters = useMemo(() => {
    const map = new Map<string, { topicId: string; name: string; count: number }>();
    for (const row of rows) {
      const existing = map.get(row.topicId);
      if (existing) existing.count += 1;
      else map.set(row.topicId, { topicId: row.topicId, name: row.topicName, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [rows]);

  const activeTopic = selectedTopic && topicFilters.some(t => t.topicId === selectedTopic) ? selectedTopic : null;
  const filtered = activeTopic ? rows.filter(r => r.topicId === activeTopic) : rows;

  const startRetest = (qids: string[]) => {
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
      mode: 'retest',
      label: 'Mistake Retest',
      questions: resolved.map(r => r.res.question),
      qids: resolved.map(r => r.qid),
      timeLimitSec: null,
    });
    router.push('/quiz/custom');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Mistakes</Text>
        <Text style={styles.subtitle}>
          {totalErrors} total {totalErrors === 1 ? 'error' : 'errors'} · {rows.length} unique{' '}
          {rows.length === 1 ? 'question' : 'questions'}
        </Text>
      </View>

      {topicFilters.length > 0 && (
        <View style={styles.filterSection}>
          <Text style={styles.filterTitle}>Filter by Topic</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            <TouchableOpacity
              style={[styles.filterChip, !activeTopic && styles.filterChipActive]}
              onPress={() => setSelectedTopic(null)}
            >
              <Text style={[styles.filterChipText, !activeTopic && styles.filterChipTextActive]}>
                All ({rows.length})
              </Text>
            </TouchableOpacity>
            {topicFilters.map(t => (
              <TouchableOpacity
                key={t.topicId}
                style={[styles.filterChip, activeTopic === t.topicId && styles.filterChipActive]}
                onPress={() => setSelectedTopic(t.topicId)}
              >
                <Text style={[styles.filterChipText, activeTopic === t.topicId && styles.filterChipTextActive]}>
                  {t.name} ({t.count})
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {filtered.length > 0 && (
        <TouchableOpacity
          style={styles.retestBtn}
          onPress={() => startRetest(filtered.map(r => r.qid))}
          activeOpacity={0.85}
        >
          <Ionicons name="refresh" size={18} color="#fff" />
          <Text style={styles.retestBtnText}>Retest Filtered ({filtered.length})</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={filtered}
        keyExtractor={item => item.qid}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.mistakeCard}
            onPress={() => startRetest([item.qid])}
            activeOpacity={0.8}
          >
            <View style={styles.mistakeInfo}>
              <View style={styles.mistakeMeta}>
                <Text style={styles.mistakeTopic}>{item.topicName}</Text>
                <Text style={styles.mistakeChapter} numberOfLines={1}>{item.chapterName}</Text>
              </View>
              <View style={styles.mistakeCount}>
                <Ionicons name="alert-circle" size={14} color="#dc2626" />
                <Text style={styles.mistakeCountText}>{item.count}x wrong</Text>
              </View>
            </View>
            <Text style={styles.mistakeQuestion} numberOfLines={3}>
              {item.questionText}
            </Text>
            <Text style={styles.retestHint}>Tap to retest this question</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-circle" size={48} color="#059669" />
            <Text style={styles.emptyText}>No mistakes yet!</Text>
            <Text style={styles.emptySub}>Wrong answers from practice sets, daily quizzes and marathons appear here for a retest.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  filterSection: { paddingBottom: 8 },
  filterTitle: { fontSize: 12, fontWeight: '700', color: '#6b7280', paddingHorizontal: 16, marginBottom: 6 },
  filterScroll: { gap: 8, paddingHorizontal: 16 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#e5e7eb' },
  filterChipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  filterChipText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  filterChipTextActive: { color: '#fff' },
  retestBtn: { marginHorizontal: 16, marginTop: 8, marginBottom: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#dc2626', paddingVertical: 13, borderRadius: 12 },
  retestBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  listContent: { padding: 16, paddingBottom: 40 },
  mistakeCard: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 10 },
  mistakeInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  mistakeMeta: { flex: 1, marginRight: 8 },
  mistakeTopic: { fontSize: 13, fontWeight: '700', color: '#2563eb' },
  mistakeChapter: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  mistakeCount: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fef2f2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  mistakeCountText: { fontSize: 11, fontWeight: '700', color: '#dc2626' },
  mistakeQuestion: { fontSize: 14, color: '#1f2937', lineHeight: 20 },
  retestHint: { fontSize: 11, fontWeight: '600', color: '#2563eb', marginTop: 8 },
  emptyState: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#111827', marginTop: 12 },
  emptySub: { fontSize: 13, color: '#6b7280', marginTop: 4, textAlign: 'center', lineHeight: 19 },
});
