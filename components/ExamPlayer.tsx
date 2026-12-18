import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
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
        <Ionicons name="document-text-outline" size={56} color="#9ca3af" />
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
              <Text style={[styles.scoreStatValue, { color: '#059669' }]}>{result.correct}</Text>
              <Text style={styles.scoreStatLabel}>Correct (+{correctMark})</Text>
            </View>
            <View style={styles.scoreStat}>
              <Text style={[styles.scoreStatValue, { color: '#dc2626' }]}>{result.wrong}</Text>
              <Text style={styles.scoreStatLabel}>Wrong ({wrongMark})</Text>
            </View>
            <View style={styles.scoreStat}>
              <Text style={[styles.scoreStatValue, { color: '#6b7280' }]}>{result.unattempted}</Text>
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
            <Ionicons name="refresh" size={18} color="#2563eb" />
            <Text style={styles.retakeBtnText}>Reattempt</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.homeBtn} onPress={() => router.replace(homeRoute as any)}>
            <Ionicons name="home" size={18} color="#fff" />
            <Text style={styles.homeBtnText}>Home</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.reviewToggle} onPress={() => setShowReview(v => !v)}>
          <Text style={styles.reviewToggleText}>{showReview ? 'Hide answer review' : 'Show answer review'}</Text>
          <Ionicons name={showReview ? 'chevron-up' : 'chevron-down'} size={18} color="#2563eb" />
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
            <Ionicons name="timer-outline" size={15} color={lowTime ? '#dc2626' : '#2563eb'} />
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
          <Ionicons name="chevron-back" size={20} color={safeIdx === 0 ? '#9ca3af' : '#374151'} />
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#f8fafc' },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#111827', marginTop: 12, marginBottom: 8 },
  primaryBtn: { marginTop: 16, backgroundColor: '#2563eb', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  primaryBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  topBar: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb', paddingTop: 10, paddingBottom: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  sectionName: { flex: 1, fontSize: 15, fontWeight: '700', color: '#111827', marginRight: 10 },
  timerPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  timerPillLow: { backgroundColor: '#fef2f2' },
  timerText: { fontSize: 14, fontWeight: '700', color: '#2563eb', fontVariant: ['tabular-nums'] },
  timerTextLow: { color: '#dc2626' },
  topSubRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 4 },
  counter: { fontSize: 12, color: '#6b7280', fontWeight: '600' },
  answeredText: { fontSize: 12, color: '#059669', fontWeight: '600' },
  palette: { paddingHorizontal: 16, paddingTop: 8, gap: 6 },
  paletteChip: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, borderColor: '#d1d5db', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  paletteChipAnswered: { backgroundColor: '#d1fae5', borderColor: '#6ee7b7' },
  paletteChipCurrent: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  paletteChipText: { fontSize: 12, fontWeight: '600', color: '#6b7280' },
  paletteChipTextAnswered: { color: '#065f46' },
  paletteChipTextCurrent: { color: '#fff' },
  content: { padding: 16, paddingBottom: 110 },
  passageBox: { backgroundColor: '#eff6ff', borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 4, borderLeftColor: '#2563eb' },
  passageLabel: { fontSize: 12, fontWeight: '700', color: '#2563eb', marginBottom: 4 },
  passageText: { fontSize: 14, color: '#1e3a8a', lineHeight: 21 },
  questionNumber: { fontSize: 12, fontWeight: '700', color: '#2563eb', marginBottom: 6 },
  questionText: { fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 14, lineHeight: 24 },
  options: { gap: 10 },
  option: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb' },
  optionSelected: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  optionMarker: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#d1d5db', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0 },
  optionMarkerSelected: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  optionMarkerText: { fontSize: 12, fontWeight: '700', color: '#6b7280' },
  optionMarkerTextSelected: { color: '#fff' },
  optionText: { fontSize: 15, color: '#111827', flex: 1, lineHeight: 21 },
  optionTextSelected: { color: '#1e3a8a', fontWeight: '600' },
  markingNote: { fontSize: 12, color: '#9ca3af', textAlign: 'center', marginTop: 16 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, paddingBottom: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  clearBtn: { paddingHorizontal: 12, paddingVertical: 12 },
  clearBtnText: { fontSize: 14, fontWeight: '600', color: '#dc2626' },
  clearBtnTextDisabled: { color: '#d1d5db' },
  navBtn: { width: 46, height: 44, borderRadius: 10, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },
  navBtnDisabled: { opacity: 0.5 },
  submitBtn: { flex: 1, backgroundColor: '#2563eb', borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  submitBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  // Result
  resultContent: { padding: 16, paddingBottom: 40 },
  scoreCard: { backgroundColor: '#2563eb', borderRadius: 16, padding: 20, marginBottom: 16 },
  scoreLabel: { fontSize: 13, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  scoreValue: { fontSize: 40, fontWeight: '800', color: '#fff', marginTop: 4 },
  scoreMax: { fontSize: 20, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },
  scoreSub: { fontSize: 13, color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  scoreStatsRow: { flexDirection: 'row', marginTop: 16, backgroundColor: '#fff', borderRadius: 12, paddingVertical: 12 },
  scoreStat: { flex: 1, alignItems: 'center' },
  scoreStatValue: { fontSize: 20, fontWeight: '800' },
  scoreStatLabel: { fontSize: 11, color: '#6b7280', marginTop: 2, textAlign: 'center' },
  resultNote: { fontSize: 12, color: '#fde68a', marginTop: 12, textAlign: 'center' },
  sectionCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 16 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 10 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  sectionRowName: { fontSize: 13, color: '#374151', flex: 1, marginRight: 8 },
  sectionRowScore: { fontSize: 13, fontWeight: '700', color: '#111827' },
  resultActions: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  retakeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#eff6ff', borderRadius: 12, paddingVertical: 14, borderWidth: 1, borderColor: '#bfdbfe' },
  retakeBtnText: { fontSize: 15, fontWeight: '700', color: '#2563eb' },
  homeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14 },
  homeBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  reviewToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, marginBottom: 6 },
  reviewToggleText: { fontSize: 14, fontWeight: '600', color: '#2563eb' },
  reviewCard: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 12 },
  reviewMeta: { fontSize: 11, fontWeight: '700', color: '#2563eb', marginBottom: 6 },
  reviewPassage: { backgroundColor: '#f8fafc', borderRadius: 8, padding: 8, marginBottom: 8 },
  reviewPassageText: { fontSize: 12, color: '#4b5563', lineHeight: 18 },
  reviewQuestion: { fontSize: 14, fontWeight: '600', color: '#111827', lineHeight: 21, marginBottom: 8 },
  reviewOption: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, marginBottom: 4, backgroundColor: '#f9fafb' },
  reviewOptionCorrect: { backgroundColor: '#f0fdf4' },
  reviewOptionWrong: { backgroundColor: '#fef2f2' },
  reviewOptionText: { fontSize: 13, color: '#374151', lineHeight: 19 },
  reviewOptionTextCorrect: { color: '#065f46', fontWeight: '600' },
  reviewOptionTextWrong: { color: '#b91c1c' },
  reviewSkipped: { fontSize: 12, color: '#9ca3af', fontStyle: 'italic', marginTop: 2 },
  reviewExplain: { fontSize: 12, color: '#4b5563', lineHeight: 18, marginTop: 8 },
});
