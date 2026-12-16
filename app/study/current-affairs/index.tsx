import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../../../store/useAppStore';
import { syncCurrentAffairs, getCAData, flattenCA } from '../../../lib/caSync';
import { formatNumber } from '../../../lib/utils';

export default function CurrentAffairsScreen() {
  const [cards, setCards] = useState<(any & { date: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await syncCurrentAffairs();
      setCards(flattenCA(data));
      setLastSync(new Date().toLocaleTimeString());
    } catch (e) {
      console.error('[CA] Load failed:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.syncRow}>
          <Text style={styles.syncText}>Last updated: {lastSync || 'Never'}</Text>
          {refreshing && <ActivityIndicator size="small" color="#2563eb" />}
        </View>
      </View>

      <FlatList
        data={cards}
        keyExtractor={(item, i) => `${item.date}-${i}`}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563eb']} />
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} activeOpacity={0.9}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardDate}>{item.date}</Text>
              <View style={styles.cardTags}>
                {item.tags?.slice(0, 3).map((tag: string, i: number) => (
                  <Text key={i} style={styles.tag}>{tag}</Text>
                ))}
              </View>
            </View>
            <Text style={styles.cardTitle}>{item.title || item.q?.slice(0, 60) || 'Update'}</Text>
            <Text style={styles.cardBody}>{item.explain || item.q || ''}</Text>
            <Text style={styles.cardSource}>Source: {item.category}</Text>
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="newspaper" size={48} color="#9ca3af" />
            <Text style={styles.emptyText}>No current affairs available</Text>
            <Text style={styles.emptySub}>Pull to refresh or check connection</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { padding: 16, paddingBottom: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  syncRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  syncText: { fontSize: 13, color: '#6b7280' },
  content: { padding: 16, paddingBottom: 100 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardDate: { fontSize: 12, fontWeight: '600', color: '#2563eb' },
  cardTags: { flexDirection: 'row', gap: 6 },
  tag: { fontSize: 10, fontWeight: '600', color: '#2563eb', backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  cardTitle: { fontSize: 14, fontWeight: '600', color: '#111827', marginBottom: 4 },
  cardBody: { fontSize: 13, color: '#4b5563', lineHeight: 19, marginBottom: 8 },
  cardSource: { fontSize: 11, color: '#9ca3af' },
  separator: { height: 1, backgroundColor: '#f3f4f6' },
  emptyState: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#111827', marginTop: 16 },
  emptySub: { fontSize: 14, color: '#6b7280', marginTop: 4, textAlign: 'center' },
});