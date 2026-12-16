import React, { useState, useMemo } from 'react';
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
import { getTopic, getQuestions } from '../../../lib/data';
import { buildSets } from '../../../lib/mechanics';

export default function MistakesScreen() {
  const { mistakes, language } = useAppStore();
  const router = useRouter();

  const mistakeEntries = useMemo(() => Object.entries(mistakes), [mistakes]);

  // Group by topic
  const topicGroups = useMemo(() => {
    const groups: Record<string, { topicName: string; questions: any[] }> = {};
    mistakeEntries.forEach(([key, entry]) => {
      const parts = key.split('-');
      if (parts.length >= 2) {
        const topicId = parts[0];
        const chapterId = parts[1];
        const topic = getTopic(topicId);
        if (topic) {
          if (!groups[topicId]) groups[topicId] = { topicName: language === 'hi' && topic.nameHi ? topic.nameHi : topic.name, questions: [] };
          groups[topicId].questions.push({ key, entry, chapterId });
        }
      }
    });
    return groups;
  }, [mistakeEntries, language]);

  const topics = Object.entries(topicGroups);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);

  const filteredQuestions = selectedTopic
    ? topicGroups[selectedTopic]?.questions ?? []
    : mistakeEntries.map(([key, entry]) => ({ key, entry, chapterId: key.split('-')[1] }));

  const handleRetest = () => {
    if (filteredQuestions.length === 0) return;
    // For retest, we'd need to build a custom quiz with these specific questions
    // For now, navigate to the first question's chapter
    if (filteredQuestions.length > 0) {
      const first = filteredQuestions[0];
      const parts = first.key.split('-');
      if (parts.length >= 3) {
        router.push(`/quiz/${parts[0]}/${parts[1]}/${parts[2]}`);
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Mistakes</Text>
        <Text style={styles.subtitle}>
          {mistakeEntries.length} total errors • {Object.keys(mistakes).length} unique questions
        </Text>
      </View>

      {topics.length > 0 && (
        <View style={styles.filterSection}>
          <Text style={styles.filterTitle}>Filter by Topic</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            <TouchableOpacity
              style={[styles.filterChip, !selectedTopic && styles.filterChipActive]}
              onPress={() => setSelectedTopic(null)}
            >
              <Text style={[styles.filterChipText, !selectedTopic && styles.filterChipTextActive]}>All</Text>
            </TouchableOpacity>
            {topics.map(([topicId, data]) => (
              <TouchableOpacity
                key={topicId}
                style={[styles.filterChip, selectedTopic === topicId && styles.filterChipActive]}
                onPress={() => setSelectedTopic(topicId)}
              >
                <Text style={[styles.filterChipText, selectedTopic === topicId && styles.filterChipTextActive]}>
                  {data.topicName} ({data.questions.length})
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {filteredQuestions.length > 0 && (
        <TouchableOpacity style={styles.retestBtn} onPress={handleRetest}>
          <Ionicons name="refresh" size={20} color="#fff" />
          <Text style={styles.retestBtnText}>Retest Filtered ({filteredQuestions.length})</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={filteredQuestions}
        keyExtractor={(item, i) => item.key}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const parts = item.key.split('-');
          const topicId = parts[0];
          const chapterId = parts[1];
          const setIndex = parts[2] ? parseInt(parts[2]) : 0;
          const qIndex = parts[3] ? parseInt(parts[3]) : 0;

          const topic = getTopic(topicId);
          const chapter = topic?.chapters.find(c => c.id === chapterId);
          const questions = chapter?.questions ?? [];
          const sets = buildSets(questions);
          const question = sets[setIndex]?.[qIndex] ? questions[sets[setIndex][qIndex]] : null;

          return (
            <TouchableOpacity
              style={styles.mistakeCard}
              onPress={() => router.push(`/quiz/${topicId}/${chapterId}/${setIndex}`)}
            >
              <View style={styles.mistakeInfo}>
                <View style={styles.mistakeMeta}>
                  <Text style={styles.mistakeTopic}>{topic?.name ?? topicId}</Text>
                  <Text style={styles.mistakeChapter}>{chapter?.name ?? chapterId}</Text>
                </View>
                <View style={styles.mistakeCount}>
                  <Ionicons name="alert-circle" size={16} color="#ef4444" />
                  <Text style={styles.mistakeCountText}>{item.entry.count}x wrong</Text>
                </View>
              </View>
              {question && (
                <Text style={styles.mistakeQuestion}>{question.q.slice(0, 100)}...</Text>
              )}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-circle" size={48} color="#059669" />
            <Text style={styles.emptyText}>No mistakes yet!</Text>
            <Text style={styles.emptySub}>Keep practicing to track your weak areas</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { padding: 20, paddingBottom: 12 },
  title: { fontSize: 24, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  filterSection: { paddingHorizontal: 16, paddingBottom: 12 },
  filterTitle: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  filterScroll: { gap: 8 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#e5e7eb' },
  filterChipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  filterChipText: { fontSize: 13, fontWeight: '500', color: '#374151' },
  filterChipTextActive: { color: '#fff' },
  retestBtn: { margin: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#dc2626', paddingVertical: 14, borderRadius: 12 },
  retestBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  listContent: { paddingHorizontal: 16, paddingBottom: 100 },
  mistakeCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 12 },
  mistakeInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  mistakeMeta: { flex: 1 },
  mistakeTopic: { fontSize: 14, fontWeight: '600', color: '#111827' },
  mistakeChapter: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  mistakeCount: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fef2f2', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  mistakeCountText: { fontSize: 12, fontWeight: '600', color: '#ef4444' },
  mistakeQuestion: { fontSize: 13, color: '#4b5563', lineHeight: 19, fontStyle: 'italic' },
  emptyState: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#111827', marginTop: 16 },
  emptySub: { fontSize: 14, color: '#6b7280', marginTop: 4 },
});