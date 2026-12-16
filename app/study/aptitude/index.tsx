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
import { useAppStore } from '../../../store/useAppStore';
import { DATA } from '../../../lib/data';

export default function AptitudeScreen() {
  const router = useRouter();
  const { language } = useAppStore();

  return (
    <FlatList
      data={DATA.aptitude.subjects}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.content}
      renderItem={({ item }) => {
        let totalQuestions = 0;
        item.chapters.forEach(ch => {
          Object.values(ch.types).forEach(t => {
            t.sets.forEach(s => { totalQuestions += s.length; });
            if (t.levels) {
              Object.values(t.levels).forEach(l => {
                l.sets.forEach(s => { totalQuestions += s.length; });
              });
            }
          });
        });

        const name = item.name;

        return (
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push(`/study/aptitude/${item.id}`)}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="calculator" size={28} color="#f59e0b" />
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.cardTitle}>{name}</Text>
              <Text style={styles.cardSub}>
                ~{totalQuestions} Questions
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
          </TouchableOpacity>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No aptitude content</Text>}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 100 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardLeft: { marginRight: 16 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  separator: { height: 1, backgroundColor: '#f3f4f6', marginLeft: 60 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
});