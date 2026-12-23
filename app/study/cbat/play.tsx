import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import {
  CBAT_BATTERIES,
  CbatBatteryId,
  CbatDrillMode,
  estimateCbatTScore,
  generateCbatDrill,
} from '../../../lib/cbat';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { formatTime, param } from '../../../lib/utils';
import { useAppStore } from '../../../store/useAppStore';

export default function CbatPlayScreen() {
  const params = useLocalSearchParams<{ batteryId?: string; mode?: string }>();
  const rawId = param(params.batteryId);
  const mode: CbatDrillMode = param(params.mode) === 'full' ? 'full' : 'sprint';
  const battery = useMemo(
    () => CBAT_BATTERIES.find(b => b.id === rawId) ?? CBAT_BATTERIES[0],
    [rawId]
  );
  const timeLimitSec = mode === 'full' ? battery.fullTimeLimitSec : battery.timeLimitSec;

  const router = useRouter();
  const recordCbatResult = useAppStore(s => s.recordCbatResult);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const [runKey, setRunKey] = useState(() => Date.now());
  const questions = useMemo(
    () => generateCbatDrill(battery.id as CbatBatteryId, runKey, mode),
    [battery.id, runKey, mode]
  );
  const total = questions.length;

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => Array(total).fill(null));
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [finished, setFinished] = useState(false);
  const [finalStats, setFinalStats] = useState<{
    correct: number;
    accuracy: number;
    avgTimeMs: number;
    tScore: number;
    passed: boolean;
  } | null>(null);
  const submittedRef = useRef(false);

  usePreventRemove(!finished, ({ repeat }) => {
    Alert.alert(
      'Leave CBAT drill?',
      'This attempt will be discarded and not recorded.',
      [
        { text: 'Stay', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () => {
            setFinished(true);
            repeat();
          },
        },
      ]
    );
  });

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(t);
  }, [finished]);

  const elapsedSec = Math.max(0, Math.floor((nowMs - startedAt) / 1000));
  const remainingSec = Math.max(0, timeLimitSec - elapsedSec);

  const finishDrill = useCallback(
    (finalAnswers: (number | null)[]) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      let correct = 0;
      let attempted = 0;
      for (let i = 0; i < questions.length; i++) {
        const a = finalAnswers[i];
        if (a !== null && a !== undefined) {
          attempted++;
          if (a === questions[i].answer) correct++;
        }
      }
      const totalMs = Math.max(1000, Date.now() - startedAt);
      const avgTimeMs = attempted > 0 ? Math.round(totalMs / attempted) : timeLimitSec * 1000;
      const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
      const tScore = estimateCbatTScore(accuracy, avgTimeMs, battery.targetMsPerQ);
      const passed = tScore >= 42;

      recordCbatResult({
        batteryId: battery.id,
        title: battery.shortTitle,
        correct,
        total,
        accuracy,
        avgTimeMs,
        estimatedTScore: tScore,
        passed,
      });

      setFinalStats({ correct, accuracy, avgTimeMs, tScore, passed });
      setFinished(true);
    },
    [questions, startedAt, total, battery, recordCbatResult, timeLimitSec]
  );

  useEffect(() => {
    if (!finished && remainingSec <= 0) {
      finishDrill(answers);
    }
  }, [finished, remainingSec, finishDrill, answers]);

  const restart = () => {
    const nextSeed = Date.now();
    submittedRef.current = false;
    setRunKey(nextSeed);
    setIndex(0);
    setAnswers(Array(total).fill(null));
    const now = Date.now();
    setStartedAt(now);
    setNowMs(now);
    setFinished(false);
    setFinalStats(null);
  };

  if (finished && finalStats) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: `${battery.shortTitle} · Result` }} />
        <ScrollView contentContainerStyle={styles.resultContent}>
          <View
            style={[
              styles.resultHero,
              { backgroundColor: finalStats.passed ? '#059669' : '#d97706' },
            ]}
          >
            <Text style={styles.resultBadge}>
              {finalStats.passed
                ? 'PRACTICE ONLY · AT/ABOVE T 42 TARGET'
                : 'PRACTICE ONLY · BELOW T 42 TARGET'}
            </Text>
            <Text style={styles.resultTScore}>Practice T-Score (illustrative): {finalStats.tScore}</Text>
            <Text style={styles.resultSub}>
              {finalStats.correct}/{total} correct ({finalStats.accuracy}%) ·{' '}
              {(finalStats.avgTimeMs / 1000).toFixed(1)}s per item
            </Text>
            <Text style={styles.resultNote}>
              Illustrative estimate from local accuracy and speed. RDSO computes official T-scores
              from the cohort mean and SD - this is not a qualification result.
            </Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.retryBtn} onPress={restart}>
              <Ionicons name="refresh" size={18} color={theme.primary} />
              <Text style={styles.retryText}>New Drill</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.doneBtn} onPress={() => router.back()}>
              <Ionicons name="checkmark" size={18} color="#fff" />
              <Text style={styles.doneText}>Back to CBAT</Text>
            </TouchableOpacity>
          </View>

          {questions.map((q, qi) => {
            const userAns = answers[qi];
            const isCorrect = userAns === q.answer;
            return (
              <View key={qi} style={styles.reviewCard}>
                <Text style={styles.reviewMeta}>
                  Item {qi + 1} · {isCorrect ? 'Correct ✓' : userAns === null ? 'Skipped' : 'Wrong ✗'}
                </Text>
                <Text style={styles.reviewPrompt}>{q.prompt}</Text>
                <Text style={styles.reviewAns}>
                  Correct: {q.options[q.answer] ?? ''}
                  {userAns !== null && !isCorrect ? `  (Yours: ${q.options[userAns] ?? ''})` : ''}
                </Text>
                <Text style={styles.reviewExplain}>{q.explain}</Text>
              </View>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  const safeIdx = Math.min(index, total - 1);
  const current = questions[safeIdx];
  const lowTime = remainingSec <= 15;

  const choose = (optIdx: number) => {
    const next = [...answers];
    next[safeIdx] = optIdx;
    setAnswers(next);
    if (safeIdx < total - 1) {
      setIndex(safeIdx + 1);
    } else {
      finishDrill(next);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: `${battery.shortTitle}${mode === 'full' ? ' · Real Exam' : ''}` }} />
      <View style={styles.topBar}>
        <Text style={styles.progressText}>
          Item {safeIdx + 1} / {total}{mode === 'full' ? ' · FULL' : ''}
        </Text>
        <View style={[styles.timerPill, lowTime && styles.timerPillLow]}>
          <Ionicons name="timer-outline" size={15} color={lowTime ? theme.danger : theme.primary} />
          <Text style={[styles.timerText, lowTime && styles.timerTextLow]}>
            {formatTime(remainingSec)}
          </Text>
        </View>
      </View>

      <Text style={styles.estimateNote}>
        Practice estimate only - not an official SSC T-score.
      </Text>

      <ScrollView contentContainerStyle={styles.playContent}>
        <Text style={styles.prompt}>{current.prompt}</Text>

        {current.visual?.type === 'grid' && (
          <View style={styles.gridWrap}>
            {current.visual.cells.map((row, ri) => (
              <View key={ri} style={styles.gridRow}>
                {row.map((cell, ci) => {
                  const isStart = cell === 'S';
                  const isTarget = cell === 'T';
                  const isBlock = cell === 'X';
                  return (
                    <View
                      key={ci}
                      style={[
                        styles.gridCell,
                        isStart && styles.gridStart,
                        isTarget && styles.gridTarget,
                        isBlock && styles.gridBlock,
                      ]}
                    >
                      <Text
                        style={[
                          styles.gridCellText,
                          (isStart || isTarget || isBlock) && styles.gridCellTextStrong,
                        ]}
                      >
                        {isBlock ? '✕' : cell === '.' ? '·' : cell}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        )}

        {current.visual?.type === 'rules' && (
          <View style={styles.rulesCard}>
            <Text style={styles.rulesLabel}>Start Order</Text>
            <Text style={styles.rulesInitial}>{current.visual.initial.join('   ')}</Text>
            {current.visual.steps.map((st, i) => (
              <Text key={i} style={styles.ruleStep}>
                Step {i + 1}: {st}
              </Text>
            ))}
          </View>
        )}

        <View style={styles.options}>
          {current.options.map((opt, oi) => (
            <TouchableOpacity
              key={oi}
              style={styles.optionBtn}
              onPress={() => choose(oi)}
              activeOpacity={0.78}
            >
              <View style={styles.optKey}>
                <Text style={styles.optKeyText}>{String.fromCharCode(65 + oi)}</Text>
              </View>
              <Text style={styles.optText}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  topBar: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: t.card, borderBottomWidth: 1, borderBottomColor: t.border },
  progressText: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  timerPill: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, backgroundColor: t.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 },
  timerPillLow: { backgroundColor: t.dangerSoft },
  timerText: { fontSize: 14, fontWeight: '700' as const, color: t.primary, fontVariant: ['tabular-nums' as const] },
  timerTextLow: { color: t.danger },
  playContent: { padding: 16, paddingBottom: 40 },
  prompt: { fontSize: 16, fontWeight: '700' as const, color: t.text, lineHeight: 24, marginBottom: 16 },
  gridWrap: { alignSelf: 'center' as const, backgroundColor: t.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: t.border, marginBottom: 18, gap: 6 },
  gridRow: { flexDirection: 'row' as const, gap: 6 },
  gridCell: { width: 46, height: 46, borderRadius: 10, backgroundColor: t.elevated, alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 1, borderColor: t.border },
  gridStart: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  gridTarget: { backgroundColor: '#059669', borderColor: '#059669' },
  gridBlock: { backgroundColor: t.dangerSoft, borderColor: t.dangerBorder },
  gridCellText: { fontSize: 18, fontWeight: '700' as const, color: t.textSub },
  gridCellTextStrong: { color: '#fff' },
  rulesCard: { backgroundColor: t.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: t.border, marginBottom: 18 },
  rulesLabel: { fontSize: 11, fontWeight: '700' as const, color: t.primary, textTransform: 'uppercase' as const, marginBottom: 4 },
  rulesInitial: { fontSize: 20, fontWeight: '800' as const, color: t.text, marginBottom: 10 },
  ruleStep: { fontSize: 13, color: t.textSub, lineHeight: 20, marginTop: 2 },
  options: { gap: 10 },
  optionBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  optKey: { width: 28, height: 28, borderRadius: 14, backgroundColor: t.elevated, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  optKeyText: { fontSize: 12, fontWeight: '700' as const, color: t.textSub },
  optText: { flex: 1, fontSize: 15, fontWeight: '600' as const, color: t.text, lineHeight: 21 },
  resultContent: { padding: 16, paddingBottom: 40 },
  resultHero: { borderRadius: 16, padding: 20, alignItems: 'center' as const, marginBottom: 14 },
  resultBadge: { fontSize: 11, fontWeight: '800' as const, color: 'rgba(255,255,255,0.9)', letterSpacing: 0.6 },
  resultTScore: { fontSize: 28, fontWeight: '800' as const, color: '#fff', marginTop: 6 },
  resultSub: { fontSize: 13, color: 'rgba(255,255,255,0.92)', marginTop: 4 },
  resultNote: { fontSize: 11, color: 'rgba(255,255,255,0.9)', marginTop: 6, textAlign: 'center' as const },
  estimateNote: { fontSize: 11, color: t.textMuted, textAlign: 'center' as const, paddingHorizontal: 16, paddingTop: 8 },
  actionsRow: { flexDirection: 'row' as const, gap: 10, marginBottom: 16 },
  retryBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primarySoft, borderRadius: 12, paddingVertical: 14, borderWidth: 1, borderColor: t.primaryBorder },
  retryText: { fontSize: 15, fontWeight: '700' as const, color: t.primary },
  doneBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primary, borderRadius: 12, paddingVertical: 14 },
  doneText: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
  reviewCard: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 14, marginBottom: 10 },
  reviewMeta: { fontSize: 11, fontWeight: '700' as const, color: t.primary, marginBottom: 4 },
  reviewPrompt: { fontSize: 14, fontWeight: '600' as const, color: t.text, lineHeight: 20, marginBottom: 6 },
  reviewAns: { fontSize: 13, fontWeight: '700' as const, color: t.success, marginBottom: 4 },
  reviewExplain: { fontSize: 12, color: t.textSub, lineHeight: 18 },
});
