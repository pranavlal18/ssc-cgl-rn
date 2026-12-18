import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { getTopicQuestionCount, getTopic } from '@/lib/data';
import {
  examWeightColor,
  examWeightLabel,
  getMasterChapters,
} from '@/lib/notes';
import { formatNumber, param } from '@/lib/utils';

export default function MasterNotesSubjectScreen() {
  const params = useLocalSearchParams<{ subjectId?: string }>();
  const subjectId = param(params.subjectId);
  const router = useRouter();
  const language = useAppStore(s => s.language);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const topic = getTopic(subjectId);
  const rows = getMasterChapters(subjectId);

  if (!topic) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Master Notes' }} />
        <Text style={styles.error}>Subject not found</Text>
      </View>
    );
  }

  const topicName = language === 'hi' && topic.nameHi ? topic.nameHi : topic.name;
  const questionCount = getTopicQuestionCount(topic);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: topicName }} />
      <FlatList
        data={rows}
        keyExtractor={item => item.chapterId}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.subjectTitle}>{topicName}</Text>
            <Text style={styles.subjectSub}>
              {rows.length} Chapters · {formatNumber(questionCount)} Questions
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const weightColor = examWeightColor(item.examWeight);
          return (
            <TouchableOpacity
              style={styles.chapterCard}
              onPress={() =>
                router.push({
                  pathname: '/study/master-notes/[subjectId]/[chapterId]',
                  params: { subjectId, chapterId: item.chapterId },
                })
              }
              activeOpacity={0.8}
            >
              <View style={styles.chapterCenter}>
                <Text style={styles.chapterTitle}>{item.title}</Text>
                <Text style={styles.chapterSub}>
                  {item.questionCount} Q · {item.readTimeMin} min read
                </Text>
              </View>
              <View style={[styles.weightBadge, { backgroundColor: `${weightColor}18` }]}>
                <Text style={[styles.weightText, { color: weightColor }]}>
                  {examWeightLabel(item.examWeight)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.textMuted} style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          );
        }}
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
  chapterCenter: { flex: 1, marginRight: 8 },
  chapterTitle: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  chapterSub: { fontSize: 12, color: t.textSub, marginTop: 3 },
  weightBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  weightText: { fontSize: 10, fontWeight: '800' as const, letterSpacing: 0.4 },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
  error: { textAlign: 'center' as const, marginTop: 40, color: t.danger },
});
