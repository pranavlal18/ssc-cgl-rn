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
import { getPYQExam } from '@/lib/data';

export default function PYQExamScreen() {
  const { examId } = useLocalSearchParams<{ examId: string }>();
  const { language } = useAppStore();
  const router = useRouter();

  const exam = getPYQExam(examId!);
  if (!exam) return <View style={styles.container}><Text style={styles.errorText}>Exam not found</Text></View>;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.examIcon}>
          <Text style={styles.emoji}>{exam.emoji || '📝'}</Text>
        </View>
        <View style={styles.examInfo}>
          <Text style={styles.examTitle}>{exam.name}</Text>
          <Text style={styles.examSub}>
            {exam.category} • {exam.sets} Papers
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Papers</Text>
        <FlatList
          data={[...Array(exam.sets)].map((_, i) => ({ id: i }))}
          keyExtractor={(_, i) => String(i)}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              style={styles.paperCard}
              onPress={() => router.push(`/mock/${examId}/${index}`)}
            >
              <View style={styles.paperLeft}>
                <Text style={styles.paperNumber}>Paper {index + 1}</Text>
              </View>
              <View style={styles.paperCenter}>
                <Text style={styles.paperTitle}>Mock Test</Text>
                <Text style={styles.paperSub}>Full length practice</Text>
              </View>
              <Ionicons name="play-circle" size={28} color="#dc2626" />
            </TouchableOpacity>
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 100 },
  header: { flexDirection: 'row', alignItems: 'center', paddingBottom: 20 },
  examIcon: { marginRight: 16 },
  emoji: { fontSize: 40 },
  examInfo: { flex: 1 },
  examTitle: { fontSize: 24, fontWeight: '700', color: '#111827' },
  examSub: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  section: { marginTop: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 12 },
  paperCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  paperLeft: { marginRight: 16 },
  paperNumber: { fontSize: 18, fontWeight: '700', color: '#dc2626' },
  paperCenter: { flex: 1 },
  paperTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  paperSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  separator: { height: 1, backgroundColor: '#f3f4f6', marginLeft: 56 },
  errorText: { textAlign: 'center', marginTop: 40, color: '#ef4444' },
});