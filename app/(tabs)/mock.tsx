import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { DATA, getPyqPaperCount } from '../../lib/data';
import { FULL_MOCK_TESTS, MOCK_TESTS } from '../../lib/mock';

export default function MockScreen() {
  const router = useRouter();
  const pyqExams = DATA.pyq.exams.filter(e => getPyqPaperCount(e.id) > 0);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.infoCard}>
        <View style={styles.infoHeader}>
          <Ionicons name="information-circle" size={20} color="#b91c1c" />
          <Text style={styles.infoTitle}>Mock Test Rules</Text>
        </View>
        <Text style={styles.infoDesc}>
          • +2 marks for each correct answer{'\n'}
          • −0.5 marks for each wrong answer{'\n'}
          • No marks deducted for skipped questions{'\n'}
          • No coins are awarded for mock tests
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Full Mock Tests · 100 Q</Text>
      <Text style={styles.sectionHint}>
        Real Tier-I pattern: 25 Reasoning + 25 GA + 25 Quant + 25 English · 200 marks · 60 min
      </Text>
      {FULL_MOCK_TESTS.map(mock => (
        <TouchableOpacity
          key={mock.id}
          style={styles.card}
          onPress={() => router.push({ pathname: '/mock/[mockId]', params: { mockId: mock.id } })}
          activeOpacity={0.8}
        >
          <View style={[styles.mockIcon, styles.fullMockIcon]}>
            <Ionicons name="ribbon" size={22} color="#7c3aed" />
          </View>
          <View style={styles.cardCenter}>
            <Text style={styles.cardTitle}>{mock.title}</Text>
            <Text style={styles.cardSub}>{mock.description}</Text>
          </View>
          <Ionicons name="play-circle" size={28} color="#7c3aed" />
        </TouchableOpacity>
      ))}

      <Text style={[styles.sectionTitle, styles.quickTitle]}>Quick Mocks · 40 Q</Text>
      <Text style={styles.sectionHint}>
        Shorter 4-section practice tests to build speed before the full mock
      </Text>
      {MOCK_TESTS.map(mock => (
        <TouchableOpacity
          key={mock.id}
          style={styles.card}
          onPress={() => router.push({ pathname: '/mock/[mockId]', params: { mockId: mock.id } })}
          activeOpacity={0.8}
        >
          <View style={styles.mockIcon}>
            <Ionicons name="trophy" size={22} color="#dc2626" />
          </View>
          <View style={styles.cardCenter}>
            <Text style={styles.cardTitle}>{mock.title}</Text>
            <Text style={styles.cardSub}>{mock.description}</Text>
          </View>
          <Ionicons name="play-circle" size={28} color="#2563eb" />
        </TouchableOpacity>
      ))}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Previous Year Papers</Text>
        <TouchableOpacity onPress={() => router.push('/study/pyq')}>
          <Text style={styles.viewAll}>View all</Text>
        </TouchableOpacity>
      </View>
      {pyqExams.map(exam => (
        <TouchableOpacity
          key={exam.id}
          style={styles.card}
          onPress={() => router.push({ pathname: '/study/pyq/[examId]', params: { examId: exam.id } })}
          activeOpacity={0.8}
        >
          <Text style={styles.emoji}>{exam.emoji || '📝'}</Text>
          <View style={styles.cardCenter}>
            <Text style={styles.cardTitle}>{exam.name}</Text>
            <Text style={styles.cardSub}>
              {exam.category ? `${exam.category} · ` : ''}{getPyqPaperCount(exam.id)} full papers available
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
        </TouchableOpacity>
      ))}
      {pyqExams.length === 0 && (
        <Text style={styles.empty}>No previous year papers bundled.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  infoCard: { padding: 14, backgroundColor: '#fef2f2', borderRadius: 12, borderWidth: 1, borderColor: '#fecaca', marginBottom: 20 },
  infoHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#991b1b' },
  infoDesc: { fontSize: 13, color: '#7f1d1d', lineHeight: 20 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 6 },
  sectionHint: { fontSize: 12, color: '#6b7280', lineHeight: 18, marginBottom: 10 },
  quickTitle: { marginTop: 14 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 10 },
  viewAll: { fontSize: 14, fontWeight: '600', color: '#2563eb' },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 8 },
  mockIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#fef2f2', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  fullMockIcon: { backgroundColor: '#f5f3ff' },
  emoji: { fontSize: 26, marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  empty: { textAlign: 'center', marginTop: 20, color: '#9ca3af' },
});
