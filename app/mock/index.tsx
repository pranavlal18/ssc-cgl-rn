import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { DATA } from '@/lib/data';

export default function MockScreen() {
  const router = useRouter();
  const { language } = useAppStore();

  return (
    <View style={styles.container}>
      <View style={styles.infoCard}>
        <View style={styles.infoIcon}>
          <Ionicons name="information-circle" size={24} color="#dc2626" />
        </View>
        <View style={styles.infoText}>
          <Text style={styles.infoTitle}>Mock Test Rules</Text>
          <Text style={styles.infoDesc}>
            • +2 marks for each correct answer
            • -0.5 marks for each wrong answer
            • No marks deducted for skipped questions
            • No coins awarded for mock tests
          </Text>
        </View>
      </View>

      <FlatList
        data={DATA.pyq.exams}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => {
          const name = language === 'hi' ? item.name : item.name;

          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push(`/mock/${item.id}`)}
            >
              <View style={styles.cardLeft}>
                <Text style={styles.emoji}>{item.emoji || '📝'}</Text>
              </View>
              <View style={styles.cardCenter}>
                <Text style={styles.cardTitle}>{name}</Text>
                <Text style={styles.cardSub}>
                  {item.category} • {item.sets} Papers
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No mock tests available</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  infoCard: { margin: 16, padding: 16, backgroundColor: '#fef2f2', borderRadius: 12, borderWidth: 1, borderColor: '#fecaca', flexDirection: 'row' },
  infoIcon: { marginRight: 12 },
  infoText: { flex: 1 },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#991b1b', marginBottom: 4 },
  infoDesc: { fontSize: 13, color: '#7f1d1d', lineHeight: 20 },
  content: { padding: 16, paddingBottom: 100 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardLeft: { marginRight: 16 },
  emoji: { fontSize: 28 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  separator: { height: 1, backgroundColor: '#f3f4f6', marginLeft: 60 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
});