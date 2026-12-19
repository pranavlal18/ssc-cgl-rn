import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import {
  SPEED_MATH_MODES,
  SpeedMathBest,
  SpeedMathModeId,
  SpeedMathModeMeta,
  SpeedMathQuestion,
  generateSpeedMathDrill,
  readSpeedMathBests,
  recordSpeedMathBest,
} from '../../lib/speedMath';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { formatTime } from '../../lib/utils';

type IconName = keyof typeof Ionicons.glyphMap;

export default function SpeedMathScreen() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const [bests, setBests] = useState<Partial<Record<SpeedMathModeId, SpeedMathBest>>>(() => readSpeedMathBests());
  const [activeMode, setActiveMode] = useState<SpeedMathModeMeta | null>(null);
  const [questions, setQuestions] = useState<SpeedMathQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [startedAt, setStartedAt] = useState(0);
  const [nowMs, setNowMs] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [finalTimeSec, setFinalTimeSec] = useState(0);
  const submittedRef = useRef(false);

  const startMode = useCallback((mode: SpeedMathModeMeta) => {
    const qs = generateSpeedMathDrill(mode.id);
    submittedRef.current = false;
    setActiveMode(mode);
    setQuestions(qs);
    setIdx(0);
    setAnswers(Array(qs.length).fill(null));
    const now = Date.now();
    setStartedAt(now);
    setNowMs(now);
    setFinished(false);
    setIsNewBest(false);
    setFinalScore(0);
    setFinalTimeSec(0);
  }, []);

  const finishDrill = useCallback(
    (finalAnswers: (number | null)[]) => {
      if (!activeMode || submittedRef.current) return;
      submittedRef.current = true;
      let correct = 0;
      for (let i = 0; i < questions.length; i++) {
        if (finalAnswers[i] === questions[i].answer) correct++;
      }
      const spent = Math.max(1, Math.min(activeMode.timeLimitSec, Math.floor((Date.now() - startedAt) / 1000)));
      const newBest = recordSpeedMathBest(activeMode.id, correct, questions.length, spent);
      setFinalScore(correct);
      setFinalTimeSec(spent);
      setIsNewBest(newBest);
      if (newBest) setBests(readSpeedMathBests());
      setFinished(true);
    },
    [activeMode, questions, startedAt]
  );

  useEffect(() => {
    if (!activeMode || finished) return;
    const t = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(t);
  }, [activeMode, finished]);

  const elapsedSec = activeMode ? Math.max(0, Math.floor((nowMs - startedAt) / 1000)) : 0;
  const remainingSec = activeMode ? Math.max(0, activeMode.timeLimitSec - elapsedSec) : 0;

  useEffect(() => {
    if (activeMode && !finished && remainingSec <= 0) {
      finishDrill(answers);
    }
  }, [activeMode, finished, remainingSec, finishDrill, answers]);

  if (!activeMode) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Stack.Screen options={{ title: 'Speed Math Drills' }} />
        <View style={styles.hero}>
          <Ionicons name="speedometer" size={28} color="#fff" />
          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>Mental Calculation Sprint</Text>
            <Text style={styles.heroSub}>
              Save 5–8 seconds per Quant/Math question in SSC CGL & RRB NTPC. Every run randomizes questions and options.
            </Text>
          </View>
        </View>

        <View style={styles.list}>
          {SPEED_MATH_MODES.map(mode => {
            const best = bests[mode.id];
            return (
              <TouchableOpacity
                key={mode.id}
                style={styles.modeCard}
                onPress={() => startMode(mode)}
                activeOpacity={0.82}
              >
                <View style={[styles.modeIcon, { backgroundColor: `${mode.color}18` }]}>
                  <Ionicons name={mode.icon as IconName} size={24} color={mode.color} />
                </View>
                <View style={styles.modeBody}>
                  <Text style={styles.modeTitle}>{mode.title}</Text>
                  <Text style={styles.modeSub}>{mode.subtitle}</Text>
                  <Text style={styles.modeMeta}>
                    {mode.questionCount} Q · {mode.timeLimitSec}s
                    {best ? ` · Best: ${best.bestScore}/${best.total} in ${best.bestTimeSec}s` : ''}
                  </Text>
                </View>
                <Ionicons name="play-circle" size={28} color={mode.color} />
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    );
  }

  if (finished) {
    const pct = questions.length > 0 ? Math.round((finalScore / questions.length) * 100) : 0;
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Stack.Screen options={{ title: `${activeMode.title} · Result` }} />
        <View style={[styles.resultCard, { backgroundColor: pct >= 75 ? '#059669' : '#2563eb' }]}>
          {isNewBest ? <Text style={styles.bestBadge}>NEW PERSONAL BEST</Text> : null}
          <Text style={styles.resultScore}>
            {finalScore} / {questions.length}
          </Text>
          <Text style={styles.resultSub}>
            {pct}% accuracy · {finalTimeSec}s total ({(finalTimeSec / Math.max(1, questions.length)).toFixed(1)}s/Q)
          </Text>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.retryBtn} onPress={() => startMode(activeMode)}>
            <Ionicons name="refresh" size={18} color={theme.primary} />
            <Text style={styles.retryText}>New Sprint</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.doneBtn} onPress={() => setActiveMode(null)}>
            <Ionicons name="grid" size={18} color="#fff" />
            <Text style={styles.doneText}>All Drills</Text>
          </TouchableOpacity>
        </View>

        {questions.map((q, qi) => {
          const picked = answers[qi];
          const ok = picked === q.answer;
          return (
            <View key={qi} style={styles.reviewCard}>
              <Text style={styles.reviewMeta}>
                Q{qi + 1} · {ok ? 'Correct ✓' : picked === null ? 'Skipped' : 'Wrong ✗'}
              </Text>
              <Text style={styles.reviewPrompt}>{q.prompt}</Text>
              <Text style={styles.reviewAns}>
                {q.explain}
                {picked !== null && !ok ? `  (Yours: ${q.options[picked] ?? ''})` : ''}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    );
  }

  const safeIdx = Math.min(idx, Math.max(0, questions.length - 1));
  const current = questions[safeIdx];
  const lowTime = remainingSec <= 12;

  const choose = (optIdx: number) => {
    const next = [...answers];
    next[safeIdx] = optIdx;
    setAnswers(next);
    if (safeIdx < questions.length - 1) {
      setIdx(safeIdx + 1);
    } else {
      finishDrill(next);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: activeMode.title }} />
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => setActiveMode(null)}>
          <Text style={styles.exitText}>Exit</Text>
        </TouchableOpacity>
        <Text style={styles.progressText}>
          {safeIdx + 1} / {questions.length}
        </Text>
        <View style={[styles.timerPill, lowTime && styles.timerPillLow]}>
          <Ionicons name="timer-outline" size={15} color={lowTime ? theme.danger : theme.primary} />
          <Text style={[styles.timerText, lowTime && styles.timerTextLow]}>{formatTime(remainingSec)}</Text>
        </View>
      </View>

      <View style={styles.playWrap}>
        <View style={styles.promptCard}>
          <Text style={styles.promptText}>{current.prompt}</Text>
        </View>
        <View style={styles.optionsGrid}>
          {current.options.map((opt, oi) => (
            <TouchableOpacity
              key={oi}
              style={styles.optBtn}
              onPress={() => choose(oi)}
              activeOpacity={0.78}
            >
              <Text style={styles.optText}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  hero: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, backgroundColor: '#1e3a8a', borderRadius: 16, padding: 16, marginBottom: 16 },
  heroText: { flex: 1 },
  heroTitle: { fontSize: 18, fontWeight: '800' as const, color: '#fff' },
  heroSub: { fontSize: 12, color: 'rgba(255,255,255,0.88)', marginTop: 3, lineHeight: 17 },
  list: { gap: 10 },
  modeCard: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 14 },
  modeIcon: { width: 46, height: 46, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const },
  modeBody: { flex: 1 },
  modeTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text },
  modeSub: { fontSize: 12, color: t.textSub, marginTop: 2 },
  modeMeta: { fontSize: 11, fontWeight: '600' as const, color: t.primary, marginTop: 4 },
  topBar: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: t.card, borderBottomWidth: 1, borderBottomColor: t.border },
  exitText: { fontSize: 14, fontWeight: '600' as const, color: t.textSub },
  progressText: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  timerPill: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, backgroundColor: t.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 },
  timerPillLow: { backgroundColor: t.dangerSoft },
  timerText: { fontSize: 14, fontWeight: '700' as const, color: t.primary, fontVariant: ['tabular-nums' as const] },
  timerTextLow: { color: t.danger },
  playWrap: { flex: 1, padding: 16, justifyContent: 'center' as const },
  promptCard: { backgroundColor: t.card, borderRadius: 18, borderWidth: 1, borderColor: t.border, paddingVertical: 38, paddingHorizontal: 20, alignItems: 'center' as const, marginBottom: 20 },
  promptText: { fontSize: 30, fontWeight: '800' as const, color: t.text, textAlign: 'center' as const },
  optionsGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 12 },
  optBtn: { width: '48%' as const, flexGrow: 1, backgroundColor: t.card, borderRadius: 14, borderWidth: 1.5, borderColor: t.border, paddingVertical: 20, alignItems: 'center' as const },
  optText: { fontSize: 20, fontWeight: '800' as const, color: t.primary },
  resultCard: { borderRadius: 16, padding: 22, alignItems: 'center' as const, marginBottom: 14 },
  bestBadge: { fontSize: 11, fontWeight: '800' as const, color: '#fef08a', letterSpacing: 0.8, marginBottom: 4 },
  resultScore: { fontSize: 34, fontWeight: '800' as const, color: '#fff' },
  resultSub: { fontSize: 13, color: 'rgba(255,255,255,0.92)', marginTop: 4 },
  actionsRow: { flexDirection: 'row' as const, gap: 10, marginBottom: 16 },
  retryBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primarySoft, borderRadius: 12, paddingVertical: 14, borderWidth: 1, borderColor: t.primaryBorder },
  retryText: { fontSize: 15, fontWeight: '700' as const, color: t.primary },
  doneBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primary, borderRadius: 12, paddingVertical: 14 },
  doneText: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
  reviewCard: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12, marginBottom: 8 },
  reviewMeta: { fontSize: 11, fontWeight: '700' as const, color: t.primary, marginBottom: 2 },
  reviewPrompt: { fontSize: 15, fontWeight: '700' as const, color: t.text },
  reviewAns: { fontSize: 13, color: t.textSub, marginTop: 2 },
});
