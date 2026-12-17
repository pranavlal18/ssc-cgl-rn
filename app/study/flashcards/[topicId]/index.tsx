import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { getTopic } from '@/lib/data';
import { formatNumber, param } from '@/lib/utils';

export default function FlashcardsTopicScreen() {
  const params = useLocalSearchParams<{ topicId?: string }>();
  const topicId = param(params.topicId);
  const router = useRouter();
  const language = useAppStore(s => s.language);
  const topic = getTopic(topicId);

  const chapters = topic
    ? topic.chapters
        .filter(ch => ch.questions.length > 0)
        .map(ch => ({
          id: ch.id,
          name: language === 'hi' && ch.nameHi ? ch.nameHi : ch.name,
          questionCount: ch.questions.length,
        }))
    : [];

  if (!topic) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Flashcards' }} />
        <Text style={styles.error}>Topic not found</Text>
      </View>
    );
  }

  const topicName = language === 'hi' && topic.nameHi ? topic.nameHi : topic.name;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: topicName }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.topicTitle}>{topicName}</Text>
          <Text style={styles.topicSub}>
            {chapters.length} Chapters · {formatNumber(chapters.reduce((s, c) => s + c.questionCount, 0))} Cards
          </Text>
        </View>

        <View style={styles.chaptersList}>
          {chapters.map(ch => (
            <TouchableOpacity
              key={ch.id}
              style={styles.chapterCard}
              onPress={() =>
                router.push({
                  pathname: '/study/flashcards/[topicId]/[chapterId]',
                  params: { topicId, chapterId: ch.id },
                })
              }
              activeOpacity={0.8}
            >
              <View style={styles.chapterLeft}>
                <Ionicons name="layers" size={22} color="#dc2626" />
              </View>
              <View style={styles.chapterCenter}>
                <Text style={styles.chapterTitle}>{ch.name}</Text>
                <Text style={styles.chapterSub}>{formatNumber(ch.questionCount)} Cards</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
            </TouchableOpacity>
          ))}
          {chapters.length === 0 && <Text style={styles.empty}>No cards in this topic</Text>}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  header: { paddingBottom: 14 },
  topicTitle: { fontSize: 20, fontWeight: '700', color: '#111827' },
  topicSub: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  chaptersList: { gap: 8 },
  chapterCard: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  chapterLeft: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#fef2f2', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  chapterCenter: { flex: 1 },
  chapterTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  chapterSub: { fontSize: 12, color: '#6b7280', marginTop: 3 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});
