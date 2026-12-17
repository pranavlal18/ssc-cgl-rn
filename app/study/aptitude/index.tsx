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
import { DATA, countAptitudeSubject } from '../../../lib/data';
import { formatNumber } from '../../../lib/utils';

export default function AptitudeScreen() {
  const router = useRouter();

  const rows = useMemo(
    () =>
      DATA.aptitude.subjects.map(subject => ({
        subject,
        questions: countAptitudeSubject(subject),
      })),
    []
  );

  return (
    <FlatList
      style={styles.container}
      data={rows}
      keyExtractor={item => item.subject.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <Text style={styles.summary}>
          Topic-wise Quant and Reasoning practice sets, grouped by type and difficulty level.
        </Text>
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          onPress={() =>
            router.push({
              pathname: '/study/aptitude/[subjectId]',
              params: { subjectId: item.subject.id },
            })
          }
          activeOpacity={0.8}
        >
          <View style={styles.cardLeft}>
            <Ionicons
              name={item.subject.id === 'quant' ? 'calculator' : 'git-network'}
              size={24}
              color="#d97706"
            />
          </View>
          <View style={styles.cardCenter}>
            <Text style={styles.cardTitle}>{item.subject.name}</Text>
            <Text style={styles.cardSub}>
              {item.subject.chapters.length} Chapters · {formatNumber(item.questions)} Questions
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
        </TouchableOpacity>
      )}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No aptitude content</Text>}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  summary: { fontSize: 13, color: '#6b7280', lineHeight: 19, marginBottom: 14 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardLeft: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 12, color: '#6b7280', marginTop: 3 },
  separator: { height: 8 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
});
