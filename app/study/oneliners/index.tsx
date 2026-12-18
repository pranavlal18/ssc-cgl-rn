import React, { useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { DATA } from '../../../lib/data';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { formatNumber } from '../../../lib/utils';

export default function OneLinersScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const rows = useMemo(
    () =>
      DATA.oneliners.subjects.map(subject => ({
        subject,
        chapters: subject.chapters.length,
        items: subject.chapters.reduce((sum, ch) => sum + (ch.itemCount ?? ch.items.length), 0),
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
          Short question-and-answer facts grouped by subject for quick revision.
        </Text>
      }
      renderItem={({ item }) => {
        const accent = item.subject.grad?.[0] ?? '#059669';
        return (
          <TouchableOpacity
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: '/study/oneliners/[subjectId]',
                params: { subjectId: item.subject.id },
              })
            }
            activeOpacity={0.8}
          >
            <View style={[styles.cardLeft, { backgroundColor: `${accent}1a` }]}>
              <Text style={styles.emoji}>{item.subject.icon || '📝'}</Text>
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.cardTitle}>{item.subject.title}</Text>
              <Text style={styles.cardSub} numberOfLines={2}>
                {item.subject.subtitle ? `${item.subject.subtitle} · ` : ''}
                {item.chapters} Chapters · {formatNumber(item.items)} One-Liners
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
          </TouchableOpacity>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No one-liners available</Text>}
    />
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  summary: { fontSize: 13, color: t.textSub, lineHeight: 19, marginBottom: 14 },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  cardLeft: { width: 42, height: 42, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  emoji: { fontSize: 22 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 3, lineHeight: 17 },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
});
