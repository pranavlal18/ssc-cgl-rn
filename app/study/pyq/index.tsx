import React, { useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { DATA, getPyqPaperCount } from '../../../lib/data';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { formatNumber } from '../../../lib/utils';

export default function PYQScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const rows = useMemo(
    () =>
      DATA.pyq.exams
        .map(exam => ({ exam, papers: getPyqPaperCount(exam.id) }))
        .filter(row => row.papers > 0)
        .sort((a, b) => b.papers - a.papers),
    []
  );

  const totalPapers = rows.reduce((sum, r) => sum + r.papers, 0);

  return (
    <FlatList
      style={styles.container}
      data={rows}
      keyExtractor={item => item.exam.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.summary}>
            Real previous-year papers with +2 / −0.5 marking. {formatNumber(totalPapers)} full papers across {rows.length} exams are bundled offline.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          onPress={() =>
            router.push({
              pathname: '/study/pyq/[examId]',
              params: { examId: item.exam.id },
            })
          }
          activeOpacity={0.8}
        >
          <View style={styles.cardLeft}>
            <Text style={styles.emoji}>{item.exam.emoji || '📝'}</Text>
          </View>
          <View style={styles.cardCenter}>
            <Text style={styles.cardTitle}>{item.exam.name}</Text>
            <Text style={styles.cardSub}>
              {item.exam.category ? `${item.exam.category.toUpperCase()} · ` : ''}
              {item.papers} full {item.papers === 1 ? 'paper' : 'papers'} · Subject-wise sets
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
        </TouchableOpacity>
      )}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListFooterComponent={
        <Text style={styles.footer}>
          More exams appear here automatically as paper sets are added to the bundled question bank.
        </Text>
      }
      ListEmptyComponent={<Text style={styles.empty}>No previous year papers bundled.</Text>}
    />
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  header: { marginBottom: 12 },
  summary: { fontSize: 13, color: t.textSub, lineHeight: 19 },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  cardLeft: { width: 44, height: 44, borderRadius: 12, backgroundColor: t.warningSoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  emoji: { fontSize: 22 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 3 },
  separator: { height: 8 },
  footer: { fontSize: 12, color: t.textMuted, lineHeight: 18, marginTop: 16, textAlign: 'center' as const },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
});
