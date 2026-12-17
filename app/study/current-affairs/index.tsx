import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CACard, flattenCA, syncCurrentAffairs } from '../../../lib/caSync';
import { formatDateISO } from '../../../lib/utils';

export default function CurrentAffairsScreen() {
  const [cards, setCards] = useState<CACard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);

  const onRefresh = () => {
    setRefreshing(true);
    syncCurrentAffairs()
      .then(data => {
        setCards(flattenCA(data));
        setLastSync(new Date().toLocaleTimeString());
      })
      .catch(e => console.warn('[CA] Load failed:', e))
      .finally(() => setRefreshing(false));
  };

  useEffect(() => {
    let active = true;
    syncCurrentAffairs()
      .then(data => {
        if (!active) return;
        setCards(flattenCA(data));
        setLastSync(new Date().toLocaleTimeString());
        setLoading(false);
      })
      .catch(e => {
        console.warn('[CA] Load failed:', e);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openSource = (url?: string) => {
    if (!url || !/^https?:\/\//i.test(url)) return;
    Linking.openURL(url).catch(() => {});
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading current affairs…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="newspaper-outline" size={18} color="#2563eb" />
          <Text style={styles.headerText}>
            {cards.length} {cards.length === 1 ? 'update' : 'updates'}
            {cards[0]?.date ? ` · Latest ${formatDateISO(cards[0].date)}` : ''}
          </Text>
        </View>
        {refreshing && <ActivityIndicator size="small" color="#2563eb" />}
      </View>
      {lastSync ? <Text style={styles.syncText}>Checked at {lastSync}</Text> : null}

      <FlatList
        data={cards}
        keyExtractor={(item, i) => `${item.date}-${i}`}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563eb']} />
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardDate}>{formatDateISO(item.date)}</Text>
              <View style={styles.cardTags}>
                {item.tags.slice(0, 3).map((tag, i) => (
                  <Text key={i} style={styles.tag}>{tag}</Text>
                ))}
              </View>
            </View>
            <Text style={styles.cardTitle}>{item.title || 'Update'}</Text>
            <Text style={styles.cardBody}>{item.body}</Text>
            {item.sourceUrl ? (
              <TouchableOpacity style={styles.sourceBtn} onPress={() => openSource(item.sourceUrl)}>
                <Ionicons name="open-outline" size={14} color="#2563eb" />
                <Text style={styles.sourceText}>Read source</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="newspaper-outline" size={48} color="#9ca3af" />
            <Text style={styles.emptyText}>No current affairs available</Text>
            <Text style={styles.emptySub}>Pull down to refresh the bundled daily news highlights.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' },
  loadingText: { fontSize: 13, color: '#6b7280', marginTop: 10 },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 2, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  headerText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  syncText: { fontSize: 11, color: '#9ca3af', paddingHorizontal: 16, paddingBottom: 6 },
  content: { padding: 16, paddingTop: 8, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e5e7eb' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardDate: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  cardTags: { flexDirection: 'row', gap: 6, flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end' },
  tag: { fontSize: 10, fontWeight: '600', color: '#2563eb', backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 6, lineHeight: 21 },
  cardBody: { fontSize: 13, color: '#4b5563', lineHeight: 20 },
  sourceBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 10, backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  sourceText: { fontSize: 12, fontWeight: '600', color: '#2563eb' },
  separator: { height: 10 },
  emptyState: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#111827', marginTop: 12 },
  emptySub: { fontSize: 13, color: '#6b7280', marginTop: 4, textAlign: 'center' },
});
