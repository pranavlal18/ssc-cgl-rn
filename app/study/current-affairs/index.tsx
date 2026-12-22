import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CACard, flattenCA, syncCurrentAffairs } from '../../../lib/caSync';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { formatDateISO } from '../../../lib/utils';
import { useAppStore } from '../../../store/useAppStore';

function caCardKey(card: CACard): string {
  return `${card.date}|${card.title.slice(0, 120)}`;
}

export default function CurrentAffairsScreen() {
  const [cards, setCards] = useState<CACard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('all');
  const caBookmarks = useAppStore(s => s.caBookmarks);
  const toggleCaBookmark = useAppStore(s => s.toggleCaBookmark);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const bookmarkSet = useMemo(() => new Set(caBookmarks), [caBookmarks]);

  const availableDates = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const c of cards) {
      if (c.date && !seen.has(c.date)) {
        seen.add(c.date);
        out.push(c.date);
      }
    }
    return out;
  }, [cards]);

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of cards) {
      for (const tag of c.tags) {
        const clean = tag.toLowerCase();
        counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag]) => tag);
  }, [cards]);

  const filteredCards = useMemo(() => {
    return cards.filter(c => {
      if (selectedDate !== 'all' && c.date !== selectedDate) return false;
      if (selectedTag === 'saved') return bookmarkSet.has(caCardKey(c));
      if (selectedTag !== 'all' && !c.tags.some(t => t.toLowerCase() === selectedTag)) return false;
      return true;
    });
  }, [cards, selectedDate, selectedTag, bookmarkSet]);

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

  const openSource = useCallback((url?: string) => {
    if (!url || !/^https?:\/\//i.test(url)) return;
    Linking.openURL(url).catch(() => {});
  }, []);

  const renderSeparator = useCallback(() => <View style={styles.separator} />, [styles.separator]);

  const renderCard = useCallback(
    ({ item }: { item: CACard }) => {
      const key = caCardKey(item);
      const saved = bookmarkSet.has(key);
      return (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardDate}>{formatDateISO(item.date)}</Text>
            <View style={styles.cardTags}>
              {item.tags.slice(0, 3).map((tag, i) => (
                <Text key={i} style={styles.tag}>{tag}</Text>
              ))}
              <TouchableOpacity
                onPress={() => toggleCaBookmark(key)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={saved ? 'bookmark' : 'bookmark-outline'}
                  size={18}
                  color={saved ? theme.primary : theme.textMuted}
                />
              </TouchableOpacity>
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
      );
    },
    [bookmarkSet, toggleCaBookmark, openSource, styles, theme.primary, theme.textMuted]
  );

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
            {filteredCards.length} of {cards.length} {cards.length === 1 ? 'update' : 'updates'}
            {cards[0]?.date ? ` · Latest ${formatDateISO(cards[0].date)}` : ''}
          </Text>
        </View>
        {refreshing && <ActivityIndicator size="small" color={theme.primary} />}
      </View>
      {lastSync ? <Text style={styles.syncText}>Checked at {lastSync}</Text> : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        nestedScrollEnabled
        directionalLockEnabled
        style={styles.filterScroll}
        contentContainerStyle={styles.filterBar}
      >
        {[
          { id: 'all', label: 'All' },
          { id: 'saved', label: `Saved (${caBookmarks.length})` },
          ...availableTags.map(t => ({ id: t, label: t })),
        ].map(chip => {
          const active = selectedTag === chip.id;
          return (
            <TouchableOpacity
              key={chip.id}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setSelectedTag(chip.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {availableDates.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled
          directionalLockEnabled
          style={styles.filterScroll}
          contentContainerStyle={styles.dateBar}
        >
          <TouchableOpacity
            style={[styles.dateChip, selectedDate === 'all' && styles.dateChipActive]}
            onPress={() => setSelectedDate('all')}
          >
            <Text style={[styles.dateChipText, selectedDate === 'all' && styles.dateChipTextActive]}>
              All Days
            </Text>
          </TouchableOpacity>
          {availableDates.map(d => {
            const active = selectedDate === d;
            return (
              <TouchableOpacity
                key={d}
                style={[styles.dateChip, active && styles.dateChipActive]}
                onPress={() => setSelectedDate(d)}
              >
                <Text style={[styles.dateChipText, active && styles.dateChipTextActive]}>
                  {formatDateISO(d)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <FlatList
        data={filteredCards}
        keyExtractor={(item, i) => `${caCardKey(item)}-${i}`}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} />
        }
        renderItem={renderCard}
        ItemSeparatorComponent={renderSeparator}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="newspaper-outline" size={48} color={theme.textMuted} />
            <Text style={styles.emptyText}>
              {selectedTag === 'saved'
                ? 'No saved current affairs yet'
                : cards.length > 0
                  ? 'No updates match these filters'
                  : 'No current affairs available'}
            </Text>
            <Text style={styles.emptySub}>
              {selectedTag === 'saved'
                ? 'Tap the bookmark icon on any card to save it for exam revision.'
                : 'Pull down to refresh daily news highlights.'}
            </Text>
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
  filterScroll: { flexGrow: 0, flexShrink: 0 },
  filterBar: { paddingLeft: 16, paddingRight: 24, paddingBottom: 6, gap: 6, alignItems: 'center' as const },
  filterChip: { flexShrink: 0, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: t.card, borderWidth: 1, borderColor: t.border },
  filterChipActive: { backgroundColor: t.primary, borderColor: t.primary },
  filterChipText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub, textTransform: 'capitalize' as const },
  filterChipTextActive: { color: '#fff' },
  dateBar: { paddingLeft: 16, paddingRight: 24, paddingBottom: 6, gap: 6, alignItems: 'center' as const },
  dateChip: { flexShrink: 0, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: t.elevated },
  dateChipActive: { backgroundColor: t.primarySoft, borderWidth: 1, borderColor: t.primaryBorder },
  dateChipText: { fontSize: 11, fontWeight: '600' as const, color: t.textSub },
  dateChipTextActive: { color: t.primary },
});
