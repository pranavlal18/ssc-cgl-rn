import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { getAptitudeSubject } from '@/lib/data';

export default function MasterNotesSubjectScreen() {
  const { subjectId } = useLocalSearchParams<{ subjectId: string }>();
  const { language } = useAppStore();
  const router = useRouter();

  const subject = getAptitudeSubject(subjectId!);
  if (!subject) return <View style={styles.container}><Text style={styles.error}>Subject not found</Text></View>;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.subjectTitle}>{subject.name}</Text>
        <Text style={styles.subjectSub}>{subject.chapters.length} Chapters</Text>
      </View>

      <FlatList
        data={subject.chapters}
        keyExtractor={item => item.id}
        renderItem={({ item }) => {
          const name = item.name;
          return (
            <TouchableOpacity
              style={styles.chapterCard}
              onPress={() => router.push(`/study/master-notes/${subjectId}/${item.id}`)}
            >
              <View style={styles.chapterLeft}>
                <Ionicons name="document-text" size={24} color="#7c3aed" />
              </View>
              <View style={styles.chapterCenter}>
                <Text style={styles.chapterTitle}>{name}</Text>
                <Text style={styles.chapterSub}>Tap to read</Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No chapters</Text>}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 100 },
  header: { paddingBottom: 16 },
  subjectTitle: { fontSize: 24, fontWeight: '700', color: '#111827' },
  subjectSub: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  chapterCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  chapterLeft: { marginRight: 16 },
  chapterCenter: { flex: 1 },
  chapterTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  chapterSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  separator: { height: 1, backgroundColor: '#f3f4f6', marginLeft: 56 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
  error: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});