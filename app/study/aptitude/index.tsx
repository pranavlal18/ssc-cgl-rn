import React, { useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { DATA, countAptitudeSubject } from '../../../lib/data';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { formatNumber } from '../../../lib/utils';

export default function AptitudeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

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
              color={theme.warning}
            />
          </View>
          <View style={styles.cardCenter}>
            <Text style={styles.cardTitle}>{item.subject.name}</Text>
            <Text style={styles.cardSub}>
              {item.subject.chapters.length} Chapters · {formatNumber(item.questions)} Questions
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
        </TouchableOpacity>
      )}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No aptitude content</Text>}
    />
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  summary: { fontSize: 13, color: t.textSub, lineHeight: 19, marginBottom: 14 },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  cardLeft: { width: 44, height: 44, borderRadius: 12, backgroundColor: t.warningSoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 3 },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
});
