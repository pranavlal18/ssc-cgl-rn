import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ExamPlayer } from '../../components/ExamPlayer';
import { ExamIntro } from '../../components/ExamIntro';
import { getMockPaper } from '../../lib/mock';
import { param } from '../../lib/utils';

export default function MockTestRoute() {
  const params = useLocalSearchParams<{ mockId?: string }>();
  const mockId = param(params.mockId);
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const paper = useMemo(() => getMockPaper(mockId), [mockId]);

  if (!paper) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Mock Test' }} />
        <Ionicons name="help-circle-outline" size={56} color="#9ca3af" />
        <Text style={styles.emptyTitle}>Mock test not found</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!started) {
    return (
      <>
        <Stack.Screen options={{ title: paper.title }} />
        <ExamIntro
          icon="trophy"
          accent="#dc2626"
          title={paper.title}
          subtitle={paper.subtitle}
          meta={[
            { label: 'Questions', value: String(paper.totalQuestions) },
            { label: 'Sections', value: String(paper.sections.length) },
            { label: 'Time', value: '60 min' },
          ]}
          rules={[
            '+2 marks for each correct answer',
            '−0.5 marks for each wrong answer',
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
        resultNote="Mock test · +2 correct · −0.5 wrong · no coins awarded"
        examMeta={{
          source: 'mock',
          examId: 'ssc_cgl_tier1',
          sourceId: paper.id,
          title: paper.title,
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#f8fafc' },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#111827', marginTop: 12, marginBottom: 8 },
  backBtn: { marginTop: 12, backgroundColor: '#2563eb', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  backBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
