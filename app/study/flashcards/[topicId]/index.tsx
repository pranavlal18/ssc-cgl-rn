import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { getTopic, getChapter, getQuestions } from '@/lib/data';
import { buildSets } from '@/lib/mechanics';

export default function FlashcardsTopicScreen() {
  const { topicId } = useLocalSearchParams<{ topicId: string }>();
  const { language } = useAppStore();
  const router = useRouter();

  const topic = getTopic(topicId!);
  if (!topic) return <View style={styles.container}><Text style={styles.error}>Topic not found</Text></View>;

  const chaptersWithCards = useMemo(() => {
    return topic.chapters.map(ch => {
      const sets = buildSets(ch.questions);
      return { ...ch, setCount: sets.length, totalQuestions: ch.questions.length };
    });
  }, [topic]);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.topicTitle}>{topic.name}</Text>
        <Text style={styles.topicSub}>{topic.chapters.length} Chapters</Text>
      </View>

      <View style={styles.chaptersList}>
        {chaptersWithCards.map(ch => (
          <TouchableOpacity
            key={ch.id}
            style={styles.chapterCard}
            onPress={() => router.push(`/study/flashcards/${topicId}/${ch.id}`)}
          >
            <View style={styles.chapterLeft}>
              <Ionicons name="layers" size={24} color="#dc2626" />
            </View>
            <View style={styles.chapterCenter}>
              <Text style={styles.chapterTitle}>{ch.name}</Text>
              <Text style={styles.chapterSub}>
                {ch.totalQuestions} Questions • {ch.setCount} Sets
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 100 },
  header: { paddingBottom: 16 },
  topicTitle: { fontSize: 24, fontWeight: '700', color: '#111827' },
  topicSub: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  chaptersList: { gap: 12 },
  chapterCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  chapterLeft: { marginRight: 16 },
  chapterCenter: { flex: 1 },
  chapterTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  chapterSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});