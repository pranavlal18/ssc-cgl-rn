import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ExamSection, ExamScore, computeExamScore } from '../lib/mock';
import { formatTime } from '../lib/utils';
import { ExamSectionResult } from '../lib/stats';
import { useAppStore } from '../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../lib/theme';

export interface ExamMeta {
  source: 'mock' | 'pyq';
  examId: string;
  sourceId: string;
  title: string;
}

interface ExamPlayerProps {
  durationSec: number;
  sections: ExamSection[];
  correctMark?: number;
  wrongMark?: number;
  resultNote?: string;
  /** Where the Home button goes in the result view. */
  homeRoute?: string;
  /** When set, each submitted attempt is recorded in exam history for Improve › Weak Areas. */
  examMeta?: ExamMeta;
}

interface FlatQuestion {
  q: ExamSection['questions'][number];
  sectionIndex: number;
  sectionName: string;
}

export function ExamPlayer({
  durationSec,
  sections,
  correctMark = 2,
  wrongMark = -0.5,
  resultNote,
  homeRoute = '/(tabs)/home',
  examMeta,
}: ExamPlayerProps) {
  const router = useRouter();
  const recordExamResult = useAppStore(s => s.recordExamResult);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const flat = useMemo<FlatQuestion[]>(
    () =>
      sections.flatMap((sec, si) =>
        sec.questions.map(q => ({ q, sectionIndex: si, sectionName: sec.name }))
      ),
    [sections]
  );
  const total = flat.length;

  const [answers, setAnswers] = useState<(number | null)[]>(() => Array(total).fill(null));
  const [idx, setIdx] = useState(0);
  const [finished, setFinished] = useState(false);
  const [result, setResult] = useState<ExamScore | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showReview, setShowReview] = useState(true);
  const submittedRef = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const elapsed = Math.max(0, Math.floor((nowMs - startedAt) / 1000));
  const remaining = Math.max(0, durationSec - elapsed);

  const submit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const questions = flat.map(f => f.q);
    const score = computeExamScore(questions, answers, correctMark, wrongMark);

    if (examMeta) {
      const sectionResults: ExamSectionResult[] = [];
      let offset = 0;
      for (const sec of sections) {
        const ans = answers.slice(offset, offset + sec.questions.length);
        const sc = computeExamScore(sec.questions, ans, correctMark, wrongMark);
        sectionResults.push({
          id: sec.id,
          name: sec.name,
          total: sec.questions.length,
          correct: sc.correct,
          wrong: sc.wrong,
          unattempted: sc.unattempted,
          score: sc.score,
          maxScore: sc.maxScore,
        });
        offset += sec.questions.length;
      }
      const spent = Math.max(
        0,
        Math.min(durationSec, Math.floor((Date.now() - startedAt) / 1000))
      );
      useAppStore.getState().recordExamResult({
        source: examMeta.source,
        examId: examMeta.examId,
        sourceId: examMeta.sourceId,
        title: examMeta.title,
        total: score.total,
        correct: score.correct,
        wrong: score.wrong,
        unattempted: score.unattempted,
        score: score.score,
        maxScore: score.maxScore,
        accuracy: score.accuracy,
        timeSpent: spent,
        sections: sectionResults,
      });
    }

    setResult(score);
    setFinished(true);
  }, [answers, flat, correctMark, wrongMark, sections, durationSec, startedAt, examMeta]);

  useEffect(() => {
    if (!finished && total > 0 && remaining <= 0) {
      submit();
    }
  }, [finished, remaining, total, submit]);

  const safeIdx = total > 0 ? Math.min(idx, total - 1) : 0;
  const current = flat[safeIdx];
  const answeredCount = answers.filter(a => a !== null).length;

  const selectOption = (optionIndex: number) => {
    if (finished) return;
    setAnswers(prev => {
      const next = [...prev];
      next[safeIdx] = optionIndex;
      return next;
    });
  };

  const clearResponse = () => {
    if (finished) return;
    setAnswers(prev => {
      const next = [...prev];
      next[safeIdx] = null;
      return next;
    });
  };

  const askSubmit = () => {
    const unattempted = total - answeredCount;
    Alert.alert(
      'Submit Test?',
      `Answered ${answeredCount} of ${total} questions.${unattempted > 0 ? ` ${unattempted} unanswered.` : ''}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Submit', onPress: submit },
      ]
    );
  };

  const retake = () => {
    submittedRef.current = false;
    setAnswers(Array(total).fill(null));
    setIdx(0);
    setResult(null);
    setFinished(false);
    const now = Date.now();
    setStartedAt(now);
    setNowMs(now);
    setShowReview(true);
  };

  if (total === 0) {
    return (
      <View style={styles.center}>
        <Ionicons name="document-text-outline" size={56} color={theme.textMuted} />
        <Text style={styles.emptyTitle}>No questions available</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
          <Text style={styles.primaryBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // -------------------------------------------------------------------------
  // Result view
  // -------------------------------------------------------------------------
  if (finished && result) {
    const sectionStats = sections.map((sec, si) => {
      const start = sections.slice(0, si).reduce((sum, s) => sum + s.questions.length, 0);
      const ans = answers.slice(start, start + sec.questions.length);
      return { name: sec.name, score: computeExamScore(sec.questions, ans, correctMark, wrongMark) };
    });
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.resultContent}>
        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>Your Score</Text>
          <Text style={styles.scoreValue}>
            {result.score}
            <Text style={styles.scoreMax}> / {result.maxScore}</Text>
          </Text>
          <Text style={styles.scoreSub}>
            {result.correct} correct · {result.wrong} wrong · {result.unattempted} unattempted
          </Text>
          <View style={styles.scoreStatsRow}>
            <View style={styles.scoreStat}>
              <Text style={[styles.scoreStatValue, { color: theme.success }]}>{result.correct}</Text>
              <Text style={styles.scoreStatLabel}>Correct (+{correctMark})</Text>
            </View>
            <View style={styles.scoreStat}>
              <Text style={[styles.scoreStatValue, { color: theme.danger }]}>{result.wrong}</Text>
              <Text style={styles.scoreStatLabel}>Wrong ({wrongMark})</Text>
            </View>
            <View style={styles.scoreStat}>
              <Text style={[styles.scoreStatValue, { color: theme.textSub }]}>{result.unattempted}</Text>
              <Text style={styles.scoreStatLabel}>Skipped</Text>
            </View>
          </View>
          {resultNote ? <Text style={styles.resultNote}>{resultNote}</Text> : null}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.cardTitle}>Section-wise score</Text>
          {sectionStats.map((s, i) => (
            <View key={i} style={styles.sectionRow}>
              <Text style={styles.sectionRowName} numberOfLines={2}>{s.name}</Text>
              <Text style={styles.sectionRowScore}>{s.score.score} / {s.score.maxScore}</Text>
            </View>
          ))}
        </View>

        <View style={styles.resultActions}>
          <TouchableOpacity style={styles.retakeBtn} onPress={retake}>
            <Ionicons name="refresh" size={18} color={theme.primary} />
            <Text style={styles.retakeBtnText}>Reattempt</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.homeBtn} onPress={() => router.replace(homeRoute as any)}>
            <Ionicons name="home" size={18} color="#fff" />
            <Text style={styles.homeBtnText}>Home</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.reviewToggle} onPress={() => setShowReview(v => !v)}>
          <Text style={styles.reviewToggleText}>{showReview ? 'Hide answer review' : 'Show answer review'}</Text>
          <Ionicons name={showReview ? 'chevron-up' : 'chevron-down'} size={18} color={theme.primary} />
        </TouchableOpacity>

        {showReview &&
          flat.map((f, i) => {
            const userAns = answers[i];
            const q = f.q;
            return (
              <View key={i} style={styles.reviewCard}>
                <Text style={styles.reviewMeta}>
                  Q{i + 1} · {f.sectionName}
                </Text>
                {q.passage ? (
                  <View style={styles.reviewPassage}>
                    <Text style={styles.reviewPassageText} numberOfLines={6}>{q.passage}</Text>
                  </View>
                ) : null}
                <Text style={styles.reviewQuestion}>{q.q}</Text>
                {q.options.map((opt, oi) => {
                  const isCorrect = oi === q.answer;
                  const isUserWrong = userAns === oi && oi !== q.answer;
                  return (
                    <View
                      key={oi}
                      style={[
                        styles.reviewOption,
                        isCorrect && styles.reviewOptionCorrect,
                        isUserWrong && styles.reviewOptionWrong,
                      ]}
                    >
                      <Text
                        style={[
                          styles.reviewOptionText,
                          isCorrect && styles.reviewOptionTextCorrect,
                          isUserWrong && styles.reviewOptionTextWrong,
                        ]}
                      >
                        {String.fromCharCode(65 + oi)}. {opt}
                        {isCorrect ? '  ✓' : isUserWrong ? '  ✗' : ''}
                      </Text>
                    </View>
                  );
                })}
                {userAns === null ? (
                  <Text style={styles.reviewSkipped}>Not attempted</Text>
                ) : null}
                {q.explain ? <Text style={styles.reviewExplain}>{q.explain}</Text> : null}
              </View>
            );
          })}
        <View style={{ height: 24 }} />
      </ScrollView>
    );
  }

  // -------------------------------------------------------------------------
  // Active exam view
  // -------------------------------------------------------------------------
  const userAnswer = answers[safeIdx];
  const lowTime = remaining <= 300;
  const isLast = safeIdx === total - 1;

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.topRow}>
          <Text style={styles.sectionName} numberOfLines={1}>{current.sectionName}</Text>
          <View style={[styles.timerPill, lowTime && styles.timerPillLow]}>
            <Ionicons name="timer-outline" size={15} color={lowTime ? theme.danger : theme.primary} />
            <Text style={[styles.timerText, lowTime && styles.timerTextLow]}>{formatTime(remaining)}</Text>
          </View>
        </View>
        <View style={styles.topSubRow}>
          <Text style={styles.counter}>Question {safeIdx + 1} of {total}</Text>
          <Text style={styles.answeredText}>{answeredCount} answered</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.palette}>
          {flat.map((_, i) => {
            const isCurrent = i === safeIdx;
            const isAnswered = answers[i] !== null;
            return (
              <TouchableOpacity
                key={i}
                style={[
                  styles.paletteChip,
                  isAnswered && styles.paletteChipAnswered,
                  isCurrent && styles.paletteChipCurrent,
                ]}
                onPress={() => setIdx(i)}
              >
                <Text
                  style={[
                    styles.paletteChipText,
                    isAnswered && styles.paletteChipTextAnswered,
                    isCurrent && styles.paletteChipTextCurrent,
                  ]}
                >
                  {i + 1}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView key={safeIdx} contentContainerStyle={styles.content}>
        {current.q.passage ? (
          <View style={styles.passageBox}>
            <Text style={styles.passageLabel}>Passage</Text>
            <Text style={styles.passageText}>{current.q.passage}</Text>
          </View>
        ) : null}
        <Text style={styles.questionNumber}>
          Q{safeIdx + 1} · {current.sectionName}
        </Text>
        <Text style={styles.questionText}>{current.q.q}</Text>
        <View style={styles.options}>
          {current.q.options.map((opt, i) => {
            const selected = userAnswer === i;
            return (
              <TouchableOpacity
                key={i}
                activeOpacity={0.8}
                style={[styles.option, selected && styles.optionSelected]}
                onPress={() => selectOption(i)}
              >
                <View style={[styles.optionMarker, selected && styles.optionMarkerSelected]}>
                  <Text style={[styles.optionMarkerText, selected && styles.optionMarkerTextSelected]}>
                    {String.fromCharCode(65 + i)}
                  </Text>
                </View>
                <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{opt}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.markingNote}>
          Marking: +{correctMark} correct · {wrongMark} wrong · 0 unattempted
        </Text>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.clearBtn} onPress={clearResponse} disabled={userAnswer === null}>
          <Text style={[styles.clearBtnText, userAnswer === null && styles.clearBtnTextDisabled]}>Clear</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.navBtn, safeIdx === 0 && styles.navBtnDisabled]}
          onPress={() => setIdx(Math.max(0, safeIdx - 1))}
          disabled={safeIdx === 0}
        >
          <Ionicons name="chevron-back" size={20} color={safeIdx === 0 ? theme.textMuted : theme.text} />
        </TouchableOpacity>
        {isLast ? (
          <TouchableOpacity style={styles.submitBtn} onPress={askSubmit}>
            <Text style={styles.submitBtnText}>Submit Test</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.submitBtn} onPress={() => setIdx(Math.min(total - 1, safeIdx + 1))}>
            <Text style={styles.submitBtnText}>Next</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  center: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, padding: 32, backgroundColor: t.bg },
  emptyTitle: { fontSize: 20, fontWeight: '700' as const, color: t.text, marginTop: 12, marginBottom: 8 },
  primaryBtn: { marginTop: 16, backgroundColor: t.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  primaryBtnText: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
  topBar: { backgroundColor: t.card, borderBottomWidth: 1, borderBottomColor: t.border, paddingTop: 10, paddingBottom: 8 },
  topRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, paddingHorizontal: 16 },
  sectionName: { flex: 1, fontSize: 15, fontWeight: '700' as const, color: t.text, marginRight: 10 },
  timerPill: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, backgroundColor: t.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  timerPillLow: { backgroundColor: t.dangerSoft },
  timerText: { fontSize: 14, fontWeight: '700' as const, color: t.primary, fontVariant: ['tabular-nums' as const] },
  timerTextLow: { color: t.danger },
  topSubRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, paddingHorizontal: 16, marginTop: 4 },
  counter: { fontSize: 12, color: t.textSub, fontWeight: '600' as const },
  answeredText: { fontSize: 12, color: t.success, fontWeight: '600' as const },
  palette: { paddingHorizontal: 16, paddingTop: 8, gap: 6 },
  paletteChip: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, alignItems: 'center' as const, justifyContent: 'center' as const },
  paletteChipAnswered: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  paletteChipCurrent: { backgroundColor: t.primary, borderColor: t.primary },
  paletteChipText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  paletteChipTextAnswered: { color: t.success },
  paletteChipTextCurrent: { color: '#fff' },
  content: { padding: 16, paddingBottom: 110 },
  passageBox: { backgroundColor: t.primarySoft, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 4, borderLeftColor: t.primary },
  passageLabel: { fontSize: 12, fontWeight: '700' as const, color: t.primary, marginBottom: 4 },
  passageText: { fontSize: 14, color: t.primaryText, lineHeight: 21 },
  questionNumber: { fontSize: 12, fontWeight: '700' as const, color: t.primary, marginBottom: 6 },
  questionText: { fontSize: 16, fontWeight: '600' as const, color: t.text, marginBottom: 14, lineHeight: 24 },
  options: { gap: 10 },
  option: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 10, borderWidth: 1, borderColor: t.border },
  optionSelected: { borderColor: t.primary, backgroundColor: t.primarySoft },
  optionMarker: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: t.border, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12, flexShrink: 0 },
  optionMarkerSelected: { backgroundColor: t.primary, borderColor: t.primary },
  optionMarkerText: { fontSize: 12, fontWeight: '700' as const, color: t.textSub },
  optionMarkerTextSelected: { color: '#fff' },
  optionText: { fontSize: 15, color: t.text, flex: 1, lineHeight: 21 },
  optionTextSelected: { color: t.primaryText, fontWeight: '600' as const },
  markingNote: { fontSize: 12, color: t.textMuted, textAlign: 'center' as const, marginTop: 16 },
  bottomBar: { position: 'absolute' as const, bottom: 0, left: 0, right: 0, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, padding: 12, paddingBottom: 16, backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.border },
  clearBtn: { paddingHorizontal: 12, paddingVertical: 12 },
  clearBtnText: { fontSize: 14, fontWeight: '600' as const, color: t.danger },
  clearBtnTextDisabled: { color: t.textMuted },
  navBtn: { width: 46, height: 44, borderRadius: 10, backgroundColor: t.elevated, alignItems: 'center' as const, justifyContent: 'center' as const },
  navBtnDisabled: { opacity: 0.5 },
  submitBtn: { flex: 1, backgroundColor: t.primary, borderRadius: 10, paddingVertical: 13, alignItems: 'center' as const },
  submitBtnText: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
  resultContent: { padding: 16, paddingBottom: 40 },
  scoreCard: { backgroundColor: t.primary, borderRadius: 16, padding: 20, marginBottom: 16 },
  scoreLabel: { fontSize: 13, color: 'rgba(255,255,255,0.8)', fontWeight: '600' as const },
  scoreValue: { fontSize: 40, fontWeight: '800' as const, color: '#fff', marginTop: 4 },
  scoreMax: { fontSize: 20, fontWeight: '600' as const, color: 'rgba(255,255,255,0.8)' },
  scoreSub: { fontSize: 13, color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  scoreStatsRow: { flexDirection: 'row' as const, marginTop: 16, backgroundColor: t.card, borderRadius: 12, paddingVertical: 12 },
  scoreStat: { flex: 1, alignItems: 'center' as const },
  scoreStatValue: { fontSize: 20, fontWeight: '800' as const },
  scoreStatLabel: { fontSize: 11, color: t.textSub, marginTop: 2, textAlign: 'center' as const },
  resultNote: { fontSize: 12, color: '#fde68a', marginTop: 12, textAlign: 'center' as const },
  sectionCard: { backgroundColor: t.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: t.border, marginBottom: 16 },
  cardTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  sectionRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingVertical: 6, borderTopWidth: 1, borderTopColor: t.borderSubtle },
  sectionRowName: { fontSize: 13, color: t.textSub, flex: 1, marginRight: 8 },
  sectionRowScore: { fontSize: 13, fontWeight: '700' as const, color: t.text },
  resultActions: { flexDirection: 'row' as const, gap: 10, marginBottom: 16 },
  retakeBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primarySoft, borderRadius: 12, paddingVertical: 14, borderWidth: 1, borderColor: t.primaryBorder },
  retakeBtnText: { fontSize: 15, fontWeight: '700' as const, color: t.primary },
  homeBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primary, borderRadius: 12, paddingVertical: 14 },
  homeBtnText: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
  reviewToggle: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, paddingVertical: 10, marginBottom: 6 },
  reviewToggleText: { fontSize: 14, fontWeight: '600' as const, color: t.primary },
  reviewCard: { backgroundColor: t.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: t.border, marginBottom: 12 },
  reviewMeta: { fontSize: 11, fontWeight: '700' as const, color: t.primary, marginBottom: 6 },
  reviewPassage: { backgroundColor: t.bg, borderRadius: 8, padding: 8, marginBottom: 8 },
  reviewPassageText: { fontSize: 12, color: t.textSub, lineHeight: 18 },
  reviewQuestion: { fontSize: 14, fontWeight: '600' as const, color: t.text, lineHeight: 21, marginBottom: 8 },
  reviewOption: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, marginBottom: 4, backgroundColor: t.elevated },
  reviewOptionCorrect: { backgroundColor: t.successSoft },
  reviewOptionWrong: { backgroundColor: t.dangerSoft },
  reviewOptionText: { fontSize: 13, color: t.textSub, lineHeight: 19 },
  reviewOptionTextCorrect: { color: t.success, fontWeight: '600' as const },
  reviewOptionTextWrong: { color: t.danger },
  reviewSkipped: { fontSize: 12, color: t.textMuted, fontStyle: 'italic' as const, marginTop: 2 },
  reviewExplain: { fontSize: 12, color: t.textSub, lineHeight: 18, marginTop: 8 },
});
