import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ExamPlayer } from '../../../../components/ExamPlayer';
import { ExamIntro } from '../../../../components/ExamIntro';
import { getPYQExam, getPyqPaper } from '../../../../lib/data';
import { RRB_WRONG_MARK, formatMarkValue } from '../../../../lib/marks';
import { AppTheme, useTheme, useThemedStyles } from '../../../../lib/theme';
import { param } from '../../../../lib/utils';

export default function PYQPaperScreen() {
  const params = useLocalSearchParams<{ examId?: string; paperIndex?: string }>();
  const examId = param(params.examId);
  const paperIndex = Number(param(params.paperIndex));
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const [started, setStarted] = useState(false);

  const exam = getPYQExam(examId);
  const paper = useMemo(
    () => (Number.isInteger(paperIndex) ? getPyqPaper(examId, paperIndex) : null),
    [examId, paperIndex]
  );

  if (!exam || !paper) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Previous Paper' }} />
        <Ionicons name="help-circle-outline" size={56} color={theme.textMuted} />
        <Text style={styles.emptyTitle}>Paper not found</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const title = `${exam.name} · Paper ${paper.index + 1}`;
  const isRailway = exam.category === 'railway';
  const correctMark = isRailway ? 1 : 2;
  const wrongMark = isRailway ? RRB_WRONG_MARK : -0.5;
  const durationMin = isRailway ? 90 : 60;
  const wrongStr = formatMarkValue(wrongMark);

  if (!started) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <ExamIntro
          icon={isRailway ? 'train' : 'trophy'}
          accent={isRailway ? '#0284c7' : '#2563eb'}
          title={title}
          subtitle="Previous year paper with real exam sections. Sections are shown one after another with a question palette."
          meta={[
            { label: 'Questions', value: String(paper.totalQuestions) },
            { label: 'Sections', value: String(paper.sections.length) },
            { label: 'Time', value: `${durationMin} min` },
          ]}
          rules={[
            `+${correctMark} mark${correctMark === 1 ? '' : 's'} for each correct answer`,
            `${wrongStr} marks for each wrong answer`,
            'No marks deducted for unattempted questions',
            'No points are awarded for previous year papers',
            'The paper auto-submits when the timer reaches zero',
          ]}
          onStart={() => setStarted(true)}
          startLabel="Start Paper"
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ExamPlayer
        durationSec={durationMin * 60}
        sections={paper.sections}
        correctMark={correctMark}
        wrongMark={wrongMark}
        resultNote={`${title} · +${correctMark} correct · ${wrongStr} wrong · no points awarded`}
        examMeta={{
          source: 'pyq',
          examId,
          sourceId: `paper_${paper.index}`,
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
