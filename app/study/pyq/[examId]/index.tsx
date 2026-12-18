import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  DATA,
  getPYQExam,
  getPyqPaperMetas,
  getPyqSubjectWise,
} from '@/lib/data';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { param } from '@/lib/utils';

function setLabel(setIndex: number): string {
  const file = DATA.pyq.sets[setIndex]?.file ?? '';
  const base = file.split('/').pop()?.replace(/\.json$/i, '') ?? '';
  const m = /(\d+)$/.exec(base);
  if (m) return `Set ${Number(m[1])}`;
  return base ? base.replace(/[_-]+/g, ' ') : `Set ${setIndex + 1}`;
}

export default function PYQExamScreen() {
  const params = useLocalSearchParams<{ examId?: string }>();
  const examId = param(params.examId);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const [tab, setTab] = useState<'papers' | 'subjects'>('papers');

  const exam = getPYQExam(examId);
  const papers = useMemo(() => getPyqPaperMetas(examId), [examId]);
  const groups = useMemo(() => getPyqSubjectWise(examId), [examId]);

  if (!exam) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Previous Papers' }} />
        <Text style={styles.error}>Exam not found</Text>
      </View>
    );
  }

  const totalQuestions = papers.length > 0 ? papers[0].questionCount : 0;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: exam.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.examIcon}>
            <Text style={styles.emoji}>{exam.emoji || '📝'}</Text>
          </View>
          <View style={styles.examInfo}>
            <Text style={styles.examTitle}>{exam.name}</Text>
            <Text style={styles.examSub}>
              {papers.length} full {papers.length === 1 ? 'paper' : 'papers'}
              {totalQuestions > 0 ? ` · ${totalQuestions} questions each` : ''} · +2 / −0.5 marking
            </Text>
          </View>
        </View>

        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, tab === 'papers' && styles.tabActive]}
            onPress={() => setTab('papers')}
          >
            <Text style={[styles.tabText, tab === 'papers' && styles.tabTextActive]}>Full Papers</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, tab === 'subjects' && styles.tabActive]}
            onPress={() => setTab('subjects')}
          >
            <Text style={[styles.tabText, tab === 'subjects' && styles.tabTextActive]}>Subject-wise</Text>
          </TouchableOpacity>
        </View>

        {tab === 'papers' ? (
          papers.length === 0 ? (
            <Text style={styles.empty}>No full papers are bundled for this exam yet.</Text>
          ) : (
            papers.map(paper => (
              <TouchableOpacity
                key={paper.index}
                style={styles.paperCard}
                onPress={() =>
                  router.push({
                    pathname: '/study/pyq/[examId]/[paperIndex]',
                    params: { examId, paperIndex: String(paper.index) },
                  })
                }
                activeOpacity={0.8}
              >
                <View style={styles.paperLeft}>
                  <Text style={styles.paperNumber}>{paper.index + 1}</Text>
                </View>
                <View style={styles.paperCenter}>
                  <Text style={styles.paperTitle}>Paper {paper.index + 1}</Text>
                  <Text style={styles.paperSub}>
                    {paper.sectionCount} sections · {paper.questionCount} questions · 60 min
                  </Text>
                </View>
                <Ionicons name="play-circle" size={28} color={theme.primary} />
              </TouchableOpacity>
            ))
          )
        ) : groups.length === 0 ? (
          <Text style={styles.empty}>No subject-wise sets are bundled for this exam yet.</Text>
        ) : (
          groups.map(group => (
            <View key={group.id} style={styles.groupCard}>
              <Text style={styles.groupTitle}>{group.name}</Text>
              {group.topics.map(topic => (
                <View key={topic.id} style={styles.topicBlock}>
                  <Text style={styles.topicName}>{topic.name}</Text>
                  <View style={styles.setGrid}>
                    {topic.sets.map(set => (
                      <TouchableOpacity
                        key={set.setIndex}
                        style={styles.setChip}
                        onPress={() =>
                          router.push({
                            pathname: '/study/pyq/[examId]/set/[setIdx]',
                            params: { examId, setIdx: String(set.setIndex) },
                          })
                        }
                        activeOpacity={0.8}
                      >
                        <Text style={styles.setChipTitle}>{setLabel(set.setIndex)}</Text>
                        <Text style={styles.setChipSub}>{set.questionCount} Q</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ))
        )}

        <View style={styles.noteBox}>
          <Ionicons name="information-circle" size={16} color={theme.primaryText} />
          <Text style={styles.noteText}>
            Full papers mix one set from every section. Subject-wise sets are timed at 15 minutes per 20 questions. No coins are awarded for papers.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 48 },
  header: { flexDirection: 'row' as const, alignItems: 'center' as const, marginBottom: 16 },
  examIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: t.warningSoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  emoji: { fontSize: 26 },
  examInfo: { flex: 1 },
  examTitle: { fontSize: 20, fontWeight: '700' as const, color: t.text },
  examSub: { fontSize: 12, color: t.textSub, marginTop: 3, lineHeight: 17 },
  tabs: { flexDirection: 'row' as const, backgroundColor: t.elevated, borderRadius: 12, padding: 4, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' as const },
  tabActive: { backgroundColor: t.card },
  tabText: { fontSize: 14, fontWeight: '600' as const, color: t.textSub },
  tabTextActive: { color: t.primary, fontWeight: '700' as const },
  paperCard: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, marginBottom: 8 },
  paperLeft: { width: 40, height: 40, borderRadius: 12, backgroundColor: t.primarySoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  paperNumber: { fontSize: 15, fontWeight: '800' as const, color: t.primary },
  paperCenter: { flex: 1, marginRight: 8 },
  paperTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text },
  paperSub: { fontSize: 12, color: t.textSub, marginTop: 2 },
  groupCard: { backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 14, marginBottom: 12 },
  groupTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  topicBlock: { marginBottom: 10 },
  topicName: { fontSize: 13, fontWeight: '600' as const, color: t.textSub, marginBottom: 8 },
  setGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  setChip: { width: '30%' as const, flexGrow: 1, backgroundColor: t.cardAlt, borderRadius: 10, borderWidth: 1, borderColor: t.border, paddingVertical: 10, alignItems: 'center' as const },
  setChipTitle: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  setChipSub: { fontSize: 11, color: t.textSub, marginTop: 1 },
  noteBox: { flexDirection: 'row' as const, gap: 8, backgroundColor: t.primarySoft, borderRadius: 10, padding: 12, marginTop: 4, alignItems: 'flex-start' as const, borderWidth: 1, borderColor: t.primaryBorder },
  noteText: { flex: 1, fontSize: 12, color: t.primaryText, lineHeight: 17 },
  empty: { textAlign: 'center' as const, marginTop: 24, color: t.textMuted, marginBottom: 12 },
  error: { textAlign: 'center' as const, marginTop: 40, color: t.danger },
});
