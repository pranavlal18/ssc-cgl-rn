import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ExamPlayer } from '../../components/ExamPlayer';
import { ExamIntro } from '../../components/ExamIntro';
import { getMockPaper } from '../../lib/mock';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { param } from '../../lib/utils';

export default function MockTestRoute() {
  const params = useLocalSearchParams<{ mockId?: string }>();
  const mockId = param(params.mockId);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const [started, setStarted] = useState(false);
  const paper = useMemo(() => getMockPaper(mockId), [mockId]);

  if (!paper) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Mock Test' }} />
        <Ionicons name="help-circle-outline" size={56} color={theme.textMuted} />
        <Text style={styles.emptyTitle}>Mock test not found</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const durationMin = Math.round(paper.durationSec / 60);
  const wrongStr = String(paper.wrongMark).replace('-', '−');

  if (!started) {
    return (
      <>
        <Stack.Screen options={{ title: paper.title }} />
        <ExamIntro
          icon={paper.examCategory === 'railway' ? 'train' : 'trophy'}
          accent={paper.examCategory === 'railway' ? '#0284c7' : '#dc2626'}
          title={paper.title}
          subtitle={paper.subtitle}
          meta={[
            { label: 'Questions', value: String(paper.totalQuestions) },
            { label: 'Sections', value: String(paper.sections.length) },
            { label: 'Time', value: `${durationMin} min` },
          ]}
          rules={[
            `+${paper.correctMark} mark${paper.correctMark === 1 ? '' : 's'} for each correct answer`,
            `${wrongStr} marks for each wrong answer`,
            'No marks deducted for unattempted questions',
            'No coins are awarded for mock tests',
            'The test auto-submits when the timer reaches zero',
          ]}
          onStart={() => setStarted(true)}
          startLabel="Start Mock Test"
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: paper.title }} />
      <ExamPlayer
        durationSec={paper.durationSec}
        sections={paper.sections}
        correctMark={paper.correctMark}
        wrongMark={paper.wrongMark}
        resultNote={`Mock test · +${paper.correctMark} correct · ${wrongStr} wrong · no coins awarded`}
        examMeta={{
          source: 'mock',
          examId: paper.examCategory === 'railway' ? 'rrb_ntpc' : 'ssc_cgl_tier1',
          sourceId: paper.id,
          title: paper.title,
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
