import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePreventRemove, useRouter } from 'expo-router';
import { fontScaleMultiplier, useAppStore } from '../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../lib/theme';
import { formatTime } from '../lib/utils';
import { openQuestionReport } from '../lib/reportQuestion';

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
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const bookmarks = useAppStore(s => s.bookmarks);
  const fontScale = useAppStore(s => s.fontScale);
  const scale = fontScaleMultiplier(fontScale);
  const fs = (base: number) => Math.round(base * scale * 10) / 10;

  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const finishedRef = useRef(false);

  usePreventRemove(!!quiz && !finished, ({ repeat }) => {
    Alert.alert(
      'Leave quiz?',
      'Your progress in this quiz will not be submitted.',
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
      setTimeout(() => router.replace('/(tabs)/home'), 0);
      return;
    }
    const params = {
      mode: result.mode,
      points: String(result.points),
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
    };
    // Let the removal guard turn off after `finished` renders before replacing.
    setTimeout(() => {
      router.replace({ pathname: '/quiz/result', params });
    }, 0);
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
            <Ionicons name={countdown ? 'timer-outline' : 'time-outline'} size={14} color={lowTime ? theme.danger : theme.primary} />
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
            <Text style={[styles.passageText, { fontSize: fs(14), lineHeight: fs(21) }]}>{question.passage}</Text>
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
                  color={bookmarked ? '#fff' : theme.primary}
                />
                <Text style={[styles.bookmarkText, bookmarked && styles.bookmarkTextActive]}>
                  {bookmarked ? 'Saved' : 'Bookmark'}
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.reportBtn}
              onPress={() =>
                openQuestionReport(question, {
                  source: quiz.label,
                  examId: quiz.mode,
                  qid: qid ?? undefined,
                  index: safeIndex,
                }).catch(() => {
                  Alert.alert(
                    'Could not open link',
                    'Check your browser or internet connection and try again.'
                  );
                })
              }
              accessibilityLabel="Report this question"
            >
              <Ionicons name="flag-outline" size={13} color={theme.textMuted} />
              <Text style={styles.reportText}>Report</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.questionText, { fontSize: fs(16), lineHeight: fs(24) }]}>{question.q}</Text>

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
                    { fontSize: fs(15), lineHeight: fs(21) },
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
                color={isCorrect ? theme.success : theme.warning}
              />
              <Text style={[styles.explanationTitle, isCorrect ? styles.explanationTitleCorrect : styles.explanationTitleWrong]}>
                {isCorrect ? 'Correct!' : `Incorrect — correct answer: ${String.fromCharCode(65 + question.answer)}`}
              </Text>
            </View>
            {question.explain ? (
              <Text style={[styles.explanationText, { fontSize: fs(14), lineHeight: fs(21) }]}>{question.explain}</Text>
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
          <Ionicons name="chevron-back" size={20} color={safeIndex === 0 ? theme.textMuted : theme.text} />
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

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  center: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, padding: 32, backgroundColor: t.bg },
  emptyTitle: { fontSize: 20, fontWeight: '700' as const, color: t.text, marginTop: 12 },
  emptySub: { fontSize: 14, color: t.textSub, textAlign: 'center' as const, marginTop: 6, lineHeight: 20 },
  primaryBtn: { marginTop: 20, backgroundColor: t.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  primaryBtnText: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, backgroundColor: t.card, borderBottomWidth: 1, borderBottomColor: t.border },
  progressTrack: { height: 5, backgroundColor: t.border, borderRadius: 3, overflow: 'hidden' as const, marginBottom: 10 },
  progressFill: { height: '100%' as const, backgroundColor: t.primary, borderRadius: 3 },
  headerRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const },
  counter: { fontSize: 15, fontWeight: '700' as const, color: t.text, flex: 1 },
  timerPill: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, backgroundColor: t.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  timerPillLow: { backgroundColor: t.dangerSoft },
  timerText: { fontSize: 14, fontWeight: '700' as const, color: t.primary, fontVariant: ['tabular-nums' as const] },
  timerTextLow: { color: t.danger },
  quizLabel: { fontSize: 12, color: t.textSub, marginTop: 6 },
  content: { padding: 16, paddingBottom: 110 },
  passageBox: { backgroundColor: t.primarySoft, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 4, borderLeftColor: t.primary },
  passageLabel: { fontSize: 12, fontWeight: '700' as const, color: t.primary, marginBottom: 4 },
  passageText: { fontSize: 14, color: t.primaryText, lineHeight: 21 },
  questionMeta: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginBottom: 8 },
  questionNumber: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  metaRight: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  bookmarkBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, borderWidth: 1, borderColor: t.primaryBorder, backgroundColor: t.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  bookmarkBtnActive: { backgroundColor: t.primary, borderColor: t.primary },
  bookmarkText: { fontSize: 12, fontWeight: '600' as const, color: t.primary },
  bookmarkTextActive: { color: '#fff' },
  reportBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, borderWidth: 1, borderColor: t.border, backgroundColor: t.elevated, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 16 },
  reportText: { fontSize: 11, fontWeight: '600' as const, color: t.textMuted },
  questionText: { fontSize: 16, fontWeight: '600' as const, color: t.text, marginBottom: 14, lineHeight: 24 },
  options: { gap: 10 },
  option: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 10, borderWidth: 1, borderColor: t.border },
  optionCorrect: { borderColor: t.success, backgroundColor: t.successSoft },
  optionWrong: { borderColor: t.danger, backgroundColor: t.dangerSoft },
  optionMarker: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: t.border, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12, flexShrink: 0 },
  optionMarkerText: { fontSize: 12, fontWeight: '700' as const, color: t.textSub },
  markerCorrect: { backgroundColor: t.success, borderColor: t.success },
  markerWrong: { backgroundColor: t.danger, borderColor: t.danger },
  optionText: { fontSize: 15, color: t.text, flex: 1, lineHeight: 21 },
  optionTextCorrect: { color: t.success, fontWeight: '600' as const },
  optionTextWrong: { color: t.danger },
  explanationBox: { marginTop: 16, padding: 14, borderRadius: 10, borderWidth: 1 },
  explanationCorrect: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  explanationWrong: { backgroundColor: t.warningSoft, borderColor: t.warningBorder },
  explanationHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, marginBottom: 6 },
  explanationTitle: { fontSize: 14, fontWeight: '700' as const, flex: 1 },
  explanationTitleCorrect: { color: t.success },
  explanationTitleWrong: { color: t.warning },
  explanationText: { fontSize: 14, color: t.textSub, lineHeight: 21 },
  hintText: { fontSize: 13, color: t.textMuted, marginTop: 16, textAlign: 'center' as const },
  bottomBar: { position: 'absolute' as const, bottom: 0, left: 0, right: 0, flexDirection: 'row' as const, gap: 10, padding: 12, paddingBottom: 16, backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.border },
  prevBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 2, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 10, backgroundColor: t.elevated },
  prevBtnDisabled: { opacity: 0.5 },
  prevBtnText: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  prevBtnTextDisabled: { color: t.textMuted },
  nextBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primary, paddingVertical: 13, borderRadius: 10 },
  submitBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.success, paddingVertical: 13, borderRadius: 10 },
});
