import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ExamPlayer } from '../../../../../components/ExamPlayer';
import { ExamIntro } from '../../../../../components/ExamIntro';
import { DATA, getPYQExam } from '../../../../../lib/data';
import { RRB_WRONG_MARK, formatMarkValue } from '../../../../../lib/marks';
import { AppTheme, useTheme, useThemedStyles } from '../../../../../lib/theme';
import { param } from '../../../../../lib/utils';

export default function PYQSetScreen() {
  const params = useLocalSearchParams<{ examId?: string; setIdx?: string }>();
  const examId = param(params.examId);
  const setIdx = Number(param(params.setIdx));
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const [started, setStarted] = useState(false);

  const exam = getPYQExam(examId);
  const info = useMemo(() => {
    if (!Number.isInteger(setIdx)) return null;
    const set = DATA.pyq.sets[setIdx];
    if (!set || set.questions.length === 0) return null;
    let match: { sectionName: string; topicName: string } | null = null;
    let fallback: { sectionName: string; topicName: string } | null = null;
    outer: for (const sec of DATA.pyq.sections) {
      for (const topic of sec.topics) {
        if (!topic.setIdx.includes(setIdx)) continue;
        if (topic.exams.includes(examId)) {
          match = { sectionName: sec.name, topicName: topic.name };
          break outer;
        }
        if (!fallback) fallback = { sectionName: sec.name, topicName: topic.name };
      }
    }
    const chosen = match ?? fallback;
    return chosen
      ? { ...chosen, questionCount: set.questions.length, questions: set.questions }
      : null;
  }, [examId, setIdx]);

  if (!exam || !info) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Previous Paper' }} />
        <Ionicons name="help-circle-outline" size={56} color={theme.textMuted} />
        <Text style={styles.emptyTitle}>Question set not found</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const title = `${exam.name} · ${info.topicName}`;
  const isRailway = exam.category === 'railway';
  const correctMark = isRailway ? 1 : 2;
  const wrongMark = isRailway ? RRB_WRONG_MARK : -0.5;
  const wrongStr = formatMarkValue(wrongMark);
  const sections = [{ id: `pyq_set:${info.topicName}`, name: info.topicName, questions: info.questions }];

  if (!started) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <ExamIntro
          icon={isRailway ? 'train' : 'document-text'}
          accent={isRailway ? '#0284c7' : '#2563eb'}
          title={title}
          subtitle={`${info.sectionName} · subject-wise previous year questions`}
          meta={[
            { label: 'Questions', value: String(info.questions.length) },
            { label: 'Time', value: '15 min' },
            { label: 'Marking', value: `+${correctMark} / ${wrongStr}` },
          ]}
          rules={[
            `+${correctMark} mark${correctMark === 1 ? '' : 's'} for each correct answer`,
            `${wrongStr} marks for each wrong answer`,
            'No marks deducted for unattempted questions',
            'No points are awarded for previous year questions',
            'The set auto-submits when the timer reaches zero',
          ]}
          onStart={() => setStarted(true)}
          startLabel="Start Set"
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ExamPlayer
        durationSec={15 * 60}
        sections={sections}
        correctMark={correctMark}
        wrongMark={wrongMark}
        resultNote={`${title} · +${correctMark} correct · ${wrongStr} wrong · no points awarded`}
        examMeta={{
          source: 'pyq',
          examId,
          sourceId: `set_${setIdx}`,
          title,
        }}
      />
    </>
  );
}

const createStyles = (t: AppTheme) => ({
  center: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, padding: 32, backgroundColor: t.bg },
  emptyTitle: { fontSize: 20, fontWeight: '700' as const, color: t.text, marginTop: 12, marginBottom: 8 },
  backBtn: { marginTop: 12, backgroundColor: t.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  backBtnText: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
});
