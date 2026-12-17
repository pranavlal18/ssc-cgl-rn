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
import {
  countAptitudeChapter,
  countAptitudeSubject,
  getAptitudeSubject,
} from '@/lib/data';
import { formatNumber, param } from '@/lib/utils';

export default function AptitudeSubjectScreen() {
  const params = useLocalSearchParams<{ subjectId?: string }>();
  const subjectId = param(params.subjectId);
  const router = useRouter();
  const subject = getAptitudeSubject(subjectId);

  if (!subject) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Aptitude' }} />
        <Text style={styles.error}>Subject not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: subject.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.subjectIcon}>
            <Ionicons
              name={subject.id === 'quant' ? 'calculator' : 'git-network'}
              size={28}
              color="#d97706"
            />
          </View>
          <View style={styles.subjectInfo}>
            <Text style={styles.subjectTitle}>{subject.name}</Text>
            <Text style={styles.subjectSub}>
              {subject.chapters.length} Chapters · {formatNumber(countAptitudeSubject(subject))} Questions
            </Text>
          </View>
        </View>

        <View style={styles.chaptersList}>
          {subject.chapters.map(ch => (
            <TouchableOpacity
              key={ch.id}
              style={styles.chapterCard}
              onPress={() =>
                router.push({
                  pathname: '/study/aptitude/[subjectId]/[chapterId]',
                  params: { subjectId, chapterId: ch.id },
                })
              }
              activeOpacity={0.8}
            >
              <View style={styles.chapterLeft}>
                <Text style={styles.chapterEmoji}>{ch.emoji || '📘'}</Text>
              </View>
              <View style={styles.chapterCenter}>
                <Text style={styles.chapterTitle}>{ch.name}</Text>
                <Text style={styles.chapterSub}>
                  {ch.types.length} Types · {formatNumber(countAptitudeChapter(ch))} Questions
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
            </TouchableOpacity>
          ))}
          {subject.chapters.length === 0 && <Text style={styles.empty}>No chapters</Text>}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', paddingBottom: 16 },
  subjectIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  subjectInfo: { flex: 1 },
  subjectTitle: { fontSize: 20, fontWeight: '700', color: '#111827' },
  subjectSub: { fontSize: 13, color: '#6b7280', marginTop: 3 },
  chaptersList: { gap: 8 },
  chapterCard: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  chapterLeft: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  chapterEmoji: { fontSize: 18 },
  chapterCenter: { flex: 1 },
  chapterTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  chapterSub: { fontSize: 12, color: '#6b7280', marginTop: 3 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});
