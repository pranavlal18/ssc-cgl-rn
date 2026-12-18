import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../store/useAppStore';
import { formatTime } from '../lib/utils';

interface QuizPlayerProps {
  /** true: remaining time from the quiz's timeLimitSec (auto-submits at 0); false: elapsed stopwatch. */
  countdown: boolean;
  /** Extra params passed through to the result screen (e.g. topic/chapter/set for retake). */
  finishParams?: Record<string, string>;
  /** While true, a missing active quiz renders a spinner instead of the empty state. */
  pending?: boolean;
  /** Custom empty-state message. */
  emptyText?: string;
}

export function QuizPlayer({ countdown, finishParams, pending, emptyText }: QuizPlayerProps) {
  const router = useRouter();
  const quiz = useAppStore(s => s.activeQuiz);
  const answerQuestion = useAppStore(s => s.answerQuestion);
  const finishQuiz = useAppStore(s => s.finishQuiz);
  const toggleBookmark = useAppStore(s => s.toggleBookmark);
  const bookmarks = useAppStore(s => s.bookmarks);

  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const finishedRef = useRef(false);

  const quizKey = quiz ? `${quiz.mode}|${quiz.startedAt}|${quiz.questions.length}` : 'none';
  const prevKeyRef = useRef(quizKey);
  useEffect(() => {
    if (prevKeyRef.current !== quizKey) {
      prevKeyRef.current = quizKey;
      finishedRef.current = false;
      setFinished(false);
      setIndex(0);
    }
  }, [quizKey]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const doFinish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFinished(true);
    const result = finishQuiz();
    if (!result) {
      finishedRef.current = false;
      setFinished(false);
      router.replace('/(tabs)/home');
      return;
    }
    router.replace({
      pathname: '/quiz/result',
      params: {
        mode: result.mode,
        coins: String(result.coins),
        accuracy: String(result.accuracy),
        correct: String(result.correct),
        wrong: String(result.wrong),
        skipped: String(result.skipped),
        total: String(result.total),
        timeSpent: String(result.timeSpent),
        maxStreak: String(result.maxStreak),
        alreadyCompleted: result.alreadyCompleted ? '1' : '0',
        breakdown: JSON.stringify(result.breakdown),
        correctQids: JSON.stringify(result.correctQids),
        wrongQids: JSON.stringify(result.wrongQids),
        ...(finishParams ?? {}),
      },
    });
  }, [finishQuiz, router, finishParams]);

  const timeLimit = quiz?.timeLimitSec ?? null;
  const elapsed =
    quiz && nowMs !== null ? Math.max(0, Math.floor((nowMs - quiz.startedAt) / 1000)) : 0;
  const remaining = countdown && timeLimit != null ? Math.max(0, timeLimit - elapsed) : null;

  useEffect(() => {
    if (countdown && remaining !== null && remaining <= 0 && quiz && !finishedRef.current) {
      doFinish();
    }
  }, [countdown, remaining, quiz, doFinish]);

  if (!quiz) {
    if (pending || finished) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      );
    }
    return (
      <View style={styles.center}>
        <Ionicons name="help-circle-outline" size={56} color="#9ca3af" />
        <Text style={styles.emptyTitle}>{emptyText ?? 'No quiz in progress'}</Text>
        <Text style={styles.emptySub}>Start a quiz from the Topics, Marathon or Daily Quiz section.</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace('/(tabs)/home')}>
          <Text style={styles.primaryBtnText}>Go to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const total = quiz.questions.length;
  const safeIndex = Math.min(index, total - 1);
  const question = quiz.questions[safeIndex];
  if (!question) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }
  const userAnswer = quiz.answers[safeIndex];
  const isAnswered = userAnswer !== null && userAnswer !== undefined;
  const isLast = safeIndex === total - 1;
  const isCorrect = isAnswered && userAnswer === question.answer;
  const qid = quiz.qids[safeIndex];
  const bookmarked = qid ? bookmarks.includes(qid) : false;
  const progress = ((safeIndex + 1) / total) * 100;
  const answeredCount = quiz.answers.filter(a => a !== null).length;
  const lowTime = countdown && remaining !== null && remaining <= 60;

  const handleOptionPress = (optionIndex: number) => {
    if (isAnswered) return;
    answerQuestion(safeIndex, optionIndex);
  };

  const handleSubmit = () => {
    const unanswered = total - answeredCount;
    const msg =
      unanswered > 0
        ? `${unanswered} question${unanswered === 1 ? ' is' : 's are'} still unanswered. Submit anyway?`
        : 'All questions have been answered.';
    Alert.alert('Submit Quiz?', msg, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Submit', onPress: doFinish },
    ]);
  };

  const handleNext = () => {
    if (isLast) {
      handleSubmit();
    } else {
      setIndex(Math.min(safeIndex + 1, total - 1));
    }
  };

  const handlePrev = () => {
    if (safeIndex > 0) setIndex(safeIndex - 1);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
        <View style={styles.headerRow}>
          <Text style={styles.counter} numberOfLines={1}>
            Question {safeIndex + 1} / {total}
          </Text>
          <View style={[styles.timerPill, lowTime && styles.timerPillLow]}>
            <Ionicons name={countdown ? 'timer-outline' : 'time-outline'} size={14} color={lowTime ? '#dc2626' : '#2563eb'} />
            <Text style={[styles.timerText, lowTime && styles.timerTextLow]}>
              {countdown && remaining !== null ? formatTime(remaining) : formatTime(elapsed)}
            </Text>
          </View>
        </View>
        <Text style={styles.quizLabel} numberOfLines={1}>
          {quiz.label} · {answeredCount}/{total} answered
        </Text>
      </View>

      <ScrollView key={safeIndex} contentContainerStyle={styles.content}>
        {question.passage ? (
          <View style={styles.passageBox}>
            <Text style={styles.passageLabel}>Passage</Text>
            <Text style={styles.passageText}>{question.passage}</Text>
          </View>
        ) : null}

        <View style={styles.questionMeta}>
          <Text style={styles.questionNumber}>Q{safeIndex + 1}</Text>
          <View style={styles.metaRight}>
            {qid ? (
              <TouchableOpacity
                style={[styles.bookmarkBtn, bookmarked && styles.bookmarkBtnActive]}
                onPress={() => toggleBookmark(qid)}
                accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Bookmark this question'}
              >
                <Ionicons
                  name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={16}
                  color={bookmarked ? '#fff' : '#2563eb'}
                />
                <Text style={[styles.bookmarkText, bookmarked && styles.bookmarkTextActive]}>
                  {bookmarked ? 'Saved' : 'Bookmark'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <Text style={styles.questionText}>{question.q}</Text>

        <View style={styles.options}>
          {question.options.map((opt, i) => {
            const showCorrect = isAnswered && i === question.answer;
            const showWrong = isAnswered && i === userAnswer && i !== question.answer;
            return (
              <TouchableOpacity
                key={i}
                activeOpacity={0.8}
                style={[
                  styles.option,
                  showCorrect && styles.optionCorrect,
                  showWrong && styles.optionWrong,
                ]}
                onPress={() => handleOptionPress(i)}
                disabled={isAnswered}
              >
                <View
                  style={[
                    styles.optionMarker,
                    showCorrect && styles.markerCorrect,
                    showWrong && styles.markerWrong,
                  ]}
                >
                  {showCorrect ? (
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  ) : showWrong ? (
                    <Ionicons name="close" size={16} color="#fff" />
                  ) : (
                    <Text style={styles.optionMarkerText}>{String.fromCharCode(65 + i)}</Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.optionText,
                    showCorrect && styles.optionTextCorrect,
                    showWrong && styles.optionTextWrong,
                  ]}
                >
                  {opt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {isAnswered ? (
          <View style={[styles.explanationBox, isCorrect ? styles.explanationCorrect : styles.explanationWrong]}>
            <View style={styles.explanationHeader}>
              <Ionicons
                name={isCorrect ? 'checkmark-circle' : 'information-circle'}
                size={18}
                color={isCorrect ? '#059669' : '#b45309'}
              />
              <Text style={[styles.explanationTitle, isCorrect ? styles.explanationTitleCorrect : styles.explanationTitleWrong]}>
                {isCorrect ? 'Correct!' : `Incorrect — correct answer: ${String.fromCharCode(65 + question.answer)}`}
              </Text>
            </View>
            {question.explain ? (
              <Text style={styles.explanationText}>{question.explain}</Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.hintText}>
            {countdown ? 'Select an answer. You can skip and come back before time runs out.' : 'Select an answer to see the explanation.'}
          </Text>
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.prevBtn, safeIndex === 0 && styles.prevBtnDisabled]}
          onPress={handlePrev}
          disabled={safeIndex === 0}
        >
          <Ionicons name="chevron-back" size={20} color={safeIndex === 0 ? '#9ca3af' : '#374151'} />
          <Text style={[styles.prevBtnText, safeIndex === 0 && styles.prevBtnTextDisabled]}>Prev</Text>
        </TouchableOpacity>

        {isLast ? (
          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
            <Text style={styles.primaryBtnText}>Submit Quiz</Text>
            <Ionicons name="checkmark-circle" size={20} color="#fff" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.nextBtn} onPress={handleNext}>
            <Text style={styles.primaryBtnText}>{isAnswered ? 'Next' : 'Skip / Next'}</Text>
            <Ionicons name="chevron-forward" size={20} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#f8fafc' },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#111827', marginTop: 12 },
  emptySub: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginTop: 6, lineHeight: 20 },
  primaryBtn: { marginTop: 20, backgroundColor: '#2563eb', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  primaryBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  progressTrack: { height: 5, backgroundColor: '#e5e7eb', borderRadius: 3, overflow: 'hidden', marginBottom: 10 },
  progressFill: { height: '100%', backgroundColor: '#2563eb', borderRadius: 3 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  counter: { fontSize: 15, fontWeight: '700', color: '#111827', flex: 1 },
  timerPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  timerPillLow: { backgroundColor: '#fef2f2' },
  timerText: { fontSize: 14, fontWeight: '700', color: '#2563eb', fontVariant: ['tabular-nums'] },
  timerTextLow: { color: '#dc2626' },
  quizLabel: { fontSize: 12, color: '#6b7280', marginTop: 6 },
  content: { padding: 16, paddingBottom: 110 },
  passageBox: { backgroundColor: '#eff6ff', borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 4, borderLeftColor: '#2563eb' },
  passageLabel: { fontSize: 12, fontWeight: '700', color: '#2563eb', marginBottom: 4 },
  passageText: { fontSize: 14, color: '#1e3a8a', lineHeight: 21 },
  questionMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  questionNumber: { fontSize: 13, fontWeight: '700', color: '#2563eb' },
  metaRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bookmarkBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: '#bfdbfe', backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  bookmarkBtnActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  bookmarkText: { fontSize: 12, fontWeight: '600', color: '#2563eb' },
  bookmarkTextActive: { color: '#fff' },
  questionText: { fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 14, lineHeight: 24 },
  options: { gap: 10 },
  option: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb' },
  optionCorrect: { borderColor: '#059669', backgroundColor: '#f0fdf4' },
  optionWrong: { borderColor: '#ef4444', backgroundColor: '#fef2f2' },
  optionMarker: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#d1d5db', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0 },
  optionMarkerText: { fontSize: 12, fontWeight: '700', color: '#6b7280' },
  markerCorrect: { backgroundColor: '#059669', borderColor: '#059669' },
  markerWrong: { backgroundColor: '#ef4444', borderColor: '#ef4444' },
  optionText: { fontSize: 15, color: '#111827', flex: 1, lineHeight: 21 },
  optionTextCorrect: { color: '#065f46', fontWeight: '600' },
  optionTextWrong: { color: '#b91c1c' },
  explanationBox: { marginTop: 16, padding: 14, borderRadius: 10, borderWidth: 1 },
  explanationCorrect: { backgroundColor: '#f0fdf4', borderColor: '#a7f3d0' },
  explanationWrong: { backgroundColor: '#fef3c7', borderColor: '#fcd34d' },
  explanationHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  explanationTitle: { fontSize: 14, fontWeight: '700', flex: 1 },
  explanationTitleCorrect: { color: '#065f46' },
  explanationTitleWrong: { color: '#92400e' },
  explanationText: { fontSize: 14, color: '#374151', lineHeight: 21 },
  hintText: { fontSize: 13, color: '#9ca3af', marginTop: 16, textAlign: 'center' },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', gap: 10, padding: 12, paddingBottom: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  prevBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 10, backgroundColor: '#f3f4f6' },
  prevBtnDisabled: { opacity: 0.5 },
  prevBtnText: { fontSize: 15, fontWeight: '600', color: '#374151' },
  prevBtnTextDisabled: { color: '#9ca3af' },
  nextBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#2563eb', paddingVertical: 13, borderRadius: 10 },
  submitBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#059669', paddingVertical: 13, borderRadius: 10 },
});
