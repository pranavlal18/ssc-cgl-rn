import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { getOnelinerSubject } from '@/lib/data';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { formatNumber, param } from '@/lib/utils';

export default function OneLinersSubjectScreen() {
  const params = useLocalSearchParams<{ subjectId?: string }>();
  const subjectId = param(params.subjectId);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const subject = getOnelinerSubject(subjectId);

  if (!subject) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'One-Liners' }} />
        <Text style={styles.error}>Subject not found</Text>
      </View>
    );
  }

  const totalItems = subject.chapters.reduce((sum, ch) => sum + (ch.itemCount ?? ch.items.length), 0);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: subject.title }} />
      <FlatList
        data={subject.chapters}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.subjectTitle}>{subject.title}</Text>
            <Text style={styles.subjectSub}>
              {subject.chapters.length} Chapters · {formatNumber(totalItems)} One-Liners
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.chapterCard}
            onPress={() =>
              router.push({
                pathname: '/study/oneliners/[subjectId]/[chapterId]',
                params: { subjectId, chapterId: item.id },
              })
            }
            activeOpacity={0.8}
          >
            <View style={styles.chapterLeft}>
              <Ionicons name="document-text" size={22} color={theme.success} />
            </View>
            <View style={styles.chapterCenter}>
              <Text style={styles.chapterTitle}>{item.title}</Text>
              <Text style={styles.chapterSub}>{formatNumber(item.itemCount ?? item.items.length)} One-Liners</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No chapters</Text>}
      />
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  header: { paddingBottom: 14 },
  subjectTitle: { fontSize: 20, fontWeight: '700' as const, color: t.text },
  subjectSub: { fontSize: 13, color: t.textSub, marginTop: 4 },
  chapterCard: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  chapterLeft: { width: 38, height: 38, borderRadius: 10, backgroundColor: t.successSoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  chapterCenter: { flex: 1 },
  chapterTitle: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  chapterSub: { fontSize: 12, color: t.textSub, marginTop: 3 },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
  error: { textAlign: 'center' as const, marginTop: 40, color: t.danger },
});
