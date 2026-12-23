import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ExamPlayer } from '../../components/ExamPlayer';
import { ExamIntro } from '../../components/ExamIntro';
import { getMockPaper } from '../../lib/mock';
import { formatMarkValue } from '../../lib/marks';
import { getDownloadedPaperById } from '../../lib/officialPapers';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { param } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';

export default function MockTestRoute() {
  const params = useLocalSearchParams<{ mockId?: string; resume?: string }>();
  const mockId = param(params.mockId);
  const resumeFlag = param(params.resume) === '1';
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const mockDraft = useAppStore(s => s.mockDraft);
  const clearMockDraft = useAppStore(s => s.clearMockDraft);
  const matchingDraft = mockDraft && mockDraft.mockId === mockId ? mockDraft : null;
  const [started, setStarted] = useState(resumeFlag && !!matchingDraft);
  const [resumeDraft, setResumeDraft] = useState(() => (resumeFlag && matchingDraft ? matchingDraft : null));
  const paper = useMemo(() => getMockPaper(mockId) ?? getDownloadedPaperById(mockId), [mockId]);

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
  const wrongStr = formatMarkValue(paper.wrongMark);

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
            'No points are awarded for mock tests',
            ...(paper.sectionDurationSec
              ? [
                  `Each section is timed separately (${Math.round(
                    paper.sectionDurationSec / 60
                  )} minutes) and closes when its timer ends`,
                ]
              : []),
            'The test auto-submits when the timer reaches zero',
          ]}
          onStart={() => {
            if (matchingDraft) {
              clearMockDraft();
              setResumeDraft(null);
            }
            setStarted(true);
          }}
          startLabel={matchingDraft ? 'Start Fresh' : 'Start Mock Test'}
        />
        {matchingDraft ? (
          <View style={styles.resumeBar}>
            <TouchableOpacity
              style={styles.resumeBtn}
              onPress={() => {
                setResumeDraft(matchingDraft);
                setStarted(true);
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="play" size={18} color="#fff" />
              <Text style={styles.resumeBtnText}>
                Resume Saved Attempt ({matchingDraft.answers.filter(a => a !== null).length}/
                {matchingDraft.answers.length} answered)
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: paper.title }} />
      <ExamPlayer
        durationSec={paper.durationSec}
        sectionDurationSec={paper.sectionDurationSec}
        sections={paper.sections}
        correctMark={paper.correctMark}
        wrongMark={paper.wrongMark}
        draftId={paper.id}
        initialDraft={resumeDraft}
        resultNote={`Mock test · +${paper.correctMark} correct · ${wrongStr} wrong · no points awarded`}
        examMeta={{
          source: paper.id.includes('_') ? 'pyq' : 'mock',
          examId: paper.examCategory === 'railway' ? 'rrb_ntpc' : paper.id.startsWith('ssc_chsl') ? 'ssc_chsl' : 'ssc_cgl_tier1',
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
  resumeBar: { padding: 16, backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.border },
  resumeBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.success, borderRadius: 12, paddingVertical: 14 },
  resumeBtnText: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
});
