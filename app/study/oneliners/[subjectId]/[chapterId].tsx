import React from 'react';
import {
  View,
  Text,
  FlatList,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { getOnelinerChapter, getOnelinerSubject } from '@/lib/data';
import { AppTheme, useThemedStyles } from '@/lib/theme';
import { formatNumber, param } from '@/lib/utils';

export default function OneLinerReaderScreen() {
  const params = useLocalSearchParams<{ subjectId?: string; chapterId?: string }>();
  const subjectId = param(params.subjectId);
  const chapterId = param(params.chapterId);
  const styles = useThemedStyles(createStyles);
  const subject = getOnelinerSubject(subjectId);
  const chapter = getOnelinerChapter(subjectId, chapterId);

  if (!subject || !chapter) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'One-Liners' }} />
        <Text style={styles.error}>Chapter not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: chapter.title }} />
      <FlatList
        data={chapter.items}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.chapterTitle}>{chapter.title}</Text>
            <Text style={styles.chapterSub}>
              {subject.title} · {formatNumber(chapter.items.length)} one-liners
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={styles.itemRow}>
            <View style={styles.numBadge}>
              <Text style={styles.numText}>{index + 1}</Text>
            </View>
            <View style={styles.itemBody}>
              <Text style={styles.question}>{item[0]}</Text>
              <View style={styles.answerRow}>
                <View style={styles.answerBar} />
                <Text style={styles.answer}>{item[1]}</Text>
              </View>
            </View>
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>No one-liners in this chapter</Text>}
      />
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  header: { paddingBottom: 14 },
  chapterTitle: { fontSize: 20, fontWeight: '700' as const, color: t.text },
  chapterSub: { fontSize: 13, color: t.textSub, marginTop: 4 },
  itemRow: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12 },
  numBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: t.successSoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 10, marginTop: 1 },
  numText: { fontSize: 11, fontWeight: '700' as const, color: t.success },
  itemBody: { flex: 1 },
  question: { fontSize: 14, fontWeight: '600' as const, color: t.text, lineHeight: 20 },
  answerRow: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, marginTop: 6 },
  answerBar: { width: 3, borderRadius: 2, backgroundColor: t.success, marginRight: 8, alignSelf: 'stretch' as const },
  answer: { flex: 1, fontSize: 13, color: t.success, lineHeight: 19 },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
  error: { textAlign: 'center' as const, marginTop: 40, color: t.danger },
});
