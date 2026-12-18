import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CACard, flattenCA, syncCurrentAffairs } from '../../../lib/caSync';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { formatDateISO } from '../../../lib/utils';

export default function CurrentAffairsScreen() {
  const [cards, setCards] = useState<CACard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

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
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={styles.loadingText}>Loading current affairs…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="newspaper-outline" size={18} color={theme.primary} />
          <Text style={styles.headerText}>
            {cards.length} {cards.length === 1 ? 'update' : 'updates'}
            {cards[0]?.date ? ` · Latest ${formatDateISO(cards[0].date)}` : ''}
          </Text>
        </View>
        {refreshing && <ActivityIndicator size="small" color={theme.primary} />}
      </View>
      {lastSync ? <Text style={styles.syncText}>Checked at {lastSync}</Text> : null}

      <FlatList
        data={cards}
        keyExtractor={(item, i) => `${item.date}-${i}`}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} />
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
                <Ionicons name="open-outline" size={14} color={theme.primary} />
                <Text style={styles.sourceText}>Read source</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="newspaper-outline" size={48} color={theme.textMuted} />
            <Text style={styles.emptyText}>No current affairs available</Text>
            <Text style={styles.emptySub}>Pull down to refresh the bundled daily news highlights.</Text>
          </View>
        }
      />
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  center: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: t.bg },
  loadingText: { fontSize: 13, color: t.textSub, marginTop: 10 },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 2, flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const },
  headerLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, flex: 1 },
  headerText: { fontSize: 13, fontWeight: '600' as const, color: t.textSub },
  syncText: { fontSize: 11, color: t.textMuted, paddingHorizontal: 16, paddingBottom: 6 },
  content: { padding: 16, paddingTop: 8, paddingBottom: 40 },
  card: { backgroundColor: t.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: t.border },
  cardHeader: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginBottom: 8 },
  cardDate: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  cardTags: { flexDirection: 'row' as const, gap: 6, flexShrink: 1, flexWrap: 'wrap' as const, justifyContent: 'flex-end' as const },
  tag: { fontSize: 10, fontWeight: '600' as const, color: t.primary, backgroundColor: t.primarySoft, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' as const },
  cardTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text, marginBottom: 6, lineHeight: 21 },
  cardBody: { fontSize: 13, color: t.textSub, lineHeight: 20 },
  sourceBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, alignSelf: 'flex-start' as const, marginTop: 10, backgroundColor: t.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  sourceText: { fontSize: 12, fontWeight: '600' as const, color: t.primary },
  separator: { height: 10 },
  emptyState: { alignItems: 'center' as const, padding: 40 },
  emptyText: { fontSize: 18, fontWeight: '600' as const, color: t.text, marginTop: 12 },
  emptySub: { fontSize: 13, color: t.textSub, marginTop: 4, textAlign: 'center' as const },
});
