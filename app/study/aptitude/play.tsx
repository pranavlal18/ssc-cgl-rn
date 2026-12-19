import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  getAptitudeChapter,
  getAptitudeSubject,
  getAptitudeType,
} from '@/lib/data';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { param } from '@/lib/utils';
import { shuffleQuizPayload } from '@/lib/shuffle';
import { useAppStore } from '@/store/useAppStore';

export default function AptitudePlayScreen() {
  const params = useLocalSearchParams<{
    subjectId?: string;
    chapterId?: string;
    typeId?: string;
    levelId?: string;
    setIndex?: string;
  }>();
  const subjectId = param(params.subjectId);
  const chapterId = param(params.chapterId);
  const typeId = param(params.typeId);
  const levelId = param(params.levelId);
  const setIdxNum = Number(param(params.setIndex));
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const recordAptitudeResult = useAppStore(s => s.recordAptitudeResult);

  const resolved = useMemo(() => {
    const type = getAptitudeType(subjectId, chapterId, typeId);
    if (!type) return null;
    const level = levelId ? type.levels.find(l => l.id === levelId) ?? null : null;
    const set = level ? level.sets[setIdxNum] : type.sets[setIdxNum];
    if (!set || set.questions.length === 0) return null;
    return {
      type,
      level,
      set,
      chapter: getAptitudeChapter(subjectId, chapterId) ?? null,
      subject: getAptitudeSubject(subjectId) ?? null,
    };
  }, [subjectId, chapterId, typeId, levelId, setIdxNum]);

  const [attemptKey, setAttemptKey] = useState(0);
  const questions = useMemo(() => {
    const raw = resolved?.set.questions ?? [];
    if (raw.length === 0) return raw;
    const { shuffleQuestions, shuffleOptions } = useAppStore.getState();
    return shuffleQuizPayload(raw, Array(raw.length).fill(null), {
      shuffleQuestions,
      shuffleOptions,
    }).questions;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved, attemptKey]);
  const total = questions.length;

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => Array(total).fill(null));
  const [finished, setFinished] = useState(false);

  if (!resolved) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Aptitude Practice' }} />
        <View style={styles.center}>
          <Ionicons name="help-circle-outline" size={56} color={theme.textMuted} />
          <Text style={styles.error}>Practice set not found</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const title = `${resolved.type.name}${resolved.level ? ` · ${resolved.level.name}` : ''} · ${resolved.set.name}`;

  const correct = answers.reduce<number>(
    (sum, a, i) => sum + (a !== null && a === questions[i].answer ? 1 : 0),
    0
  );
  const attempted = answers.filter(a => a !== null).length;
  const wrong = attempted - correct;
  const skipped = total - attempted;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

  const restart = () => {
    setAttemptKey(k => k + 1);
    setAnswers(Array(total).fill(null));
    setIndex(0);
    setFinished(false);
  };

  const finishSet = () => {
    recordAptitudeResult(subjectId, chapterId, correct, total);
    setFinished(true);
  };

  if (finished) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Practice Result' }} />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>{resolved.chapter?.name ?? 'Aptitude'}</Text>
            <Text style={styles.summaryTitle}>{resolved.type.name}</Text>
            <Text style={styles.summaryScore}>
              {correct} / {total}
            </Text>
            <Text style={styles.summarySub}>
              {accuracy}% accuracy · {wrong} wrong · {skipped} skipped
            </Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.retryBtn} onPress={restart}>
              <Ionicons name="refresh" size={18} color={theme.warning} />
              <Text style={styles.retryBtnText}>Try Again</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryBtnFlex} onPress={() => router.back()}>
              <Ionicons name="checkmark" size={18} color="#fff" />
              <Text style={styles.primaryBtnText}>Done</Text>
            </TouchableOpacity>
          </View>

          {questions.map((q, qi) => {
            const userAns = answers[qi];
            return (
              <View key={qi} style={styles.reviewCard}>
                <Text style={styles.reviewMeta}>Q{qi + 1}</Text>
                {q.passage ? (
                  <Text style={styles.reviewPassage} numberOfLines={5}>
                    {q.passage}
                  </Text>
                ) : null}
                <Text style={styles.reviewQuestion}>{q.q}</Text>
                {q.options.map((opt, oi) => {
                  const isCorrect = oi === q.answer;
                  const isUserWrong = userAns === oi && oi !== q.answer;
                  return (
                    <Text
                      key={oi}
                      style={[
                        styles.reviewOption,
                        isCorrect && styles.reviewOptionCorrect,
                        isUserWrong && styles.reviewOptionWrong,
                      ]}
                    >
                      {String.fromCharCode(65 + oi)}. {opt}
                      {isCorrect ? '  ✓' : isUserWrong ? '  ✗' : ''}
                    </Text>
                  );
                })}
                {userAns === null ? <Text style={styles.reviewSkipped}>Skipped</Text> : null}
                {q.explain ? <Text style={styles.reviewExplain}>{q.explain}</Text> : null}
              </View>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  const safeIdx = Math.min(index, total - 1);
  const question = questions[safeIdx];
  const userAnswer = answers[safeIdx];
  const isAnswered = userAnswer !== null;
  const isLast = safeIdx === total - 1;
  const answeredCount = answers.filter(a => a !== null).length;
  const isCorrect = isAnswered && userAnswer === question.answer;
  const progress = ((safeIdx + 1) / total) * 100;

  const choose = (optionIndex: number) => {
    if (isAnswered) return;
    setAnswers(prev => {
      const next = [...prev];
      next[safeIdx] = optionIndex;
      return next;
    });
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: resolved.type.name }} />
      <View style={styles.progressHeader}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>
            Question {safeIdx + 1} / {total}
          </Text>
          <Text style={styles.progressCount}>{answeredCount} answered</Text>
        </View>
        <Text style={styles.setTitle} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <ScrollView key={safeIdx} contentContainerStyle={styles.content}>
        {question.passage ? (
          <View style={styles.passageBox}>
            <Text style={styles.passageLabel}>Passage</Text>
            <Text style={styles.passageText}>{question.passage}</Text>
          </View>
        ) : null}

        <Text style={styles.questionNumber}>Q{safeIdx + 1}</Text>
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
                onPress={() => choose(i)}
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
          <View style={[styles.explainBox, isCorrect ? styles.explainCorrect : styles.explainWrong]}>
            <View style={styles.explainHeader}>
              <Ionicons
                name={isCorrect ? 'checkmark-circle' : 'information-circle'}
                size={18}
                color={isCorrect ? theme.success : theme.warning}
              />
              <Text style={[styles.explainTitle, { color: isCorrect ? theme.success : theme.warning }]}>
                {isCorrect
                  ? 'Correct!'
                  : `Incorrect — correct answer: ${String.fromCharCode(65 + question.answer)}`}
              </Text>
            </View>
            {question.explain ? <Text style={styles.explainText}>{question.explain}</Text> : null}
          </View>
        ) : (
          <Text style={styles.hint}>Select an option to check your answer.</Text>
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.prevBtn, safeIdx === 0 && styles.disabledBtn]}
          onPress={() => setIndex(Math.max(0, safeIdx - 1))}
          disabled={safeIdx === 0}
        >
          <Ionicons name="chevron-back" size={20} color={safeIdx === 0 ? theme.textMuted : theme.textSub} />
          <Text style={[styles.prevBtnText, safeIdx === 0 && styles.disabledText]}>Prev</Text>
        </TouchableOpacity>

        {isLast ? (
          <TouchableOpacity style={styles.finishBtn} onPress={finishSet}>
            <Text style={styles.primaryBtnText}>Finish Set</Text>
            <Ionicons name="checkmark-circle" size={20} color="#fff" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.nextBtn} onPress={() => setIndex(Math.min(total - 1, safeIdx + 1))}>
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
  center: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, padding: 32 },
  error: { fontSize: 17, fontWeight: '600' as const, color: t.text, marginTop: 12, marginBottom: 8 },
  content: { padding: 16, paddingBottom: 110 },
  progressHeader: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, backgroundColor: t.card, borderBottomWidth: 1, borderBottomColor: t.border },
  progressTrack: { height: 5, backgroundColor: t.border, borderRadius: 3, overflow: 'hidden' as const, marginBottom: 8 },
  progressFill: { height: '100%' as const, backgroundColor: t.warning, borderRadius: 3 },
  progressRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const },
  progressText: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  progressCount: { fontSize: 12, fontWeight: '600' as const, color: t.success },
  setTitle: { fontSize: 12, color: t.textSub, marginTop: 4 },
  passageBox: { backgroundColor: t.primarySoft, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 4, borderLeftColor: t.primary },
  passageLabel: { fontSize: 12, fontWeight: '700' as const, color: t.primary, marginBottom: 4 },
  passageText: { fontSize: 14, color: t.primaryText, lineHeight: 21 },
  questionNumber: { fontSize: 12, fontWeight: '700' as const, color: t.warning, marginBottom: 6 },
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
  explainBox: { marginTop: 16, padding: 14, borderRadius: 10, borderWidth: 1 },
  explainCorrect: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  explainWrong: { backgroundColor: t.warningSoft, borderColor: t.warningBorder },
  explainHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, marginBottom: 6 },
  explainTitle: { fontSize: 14, fontWeight: '700' as const, flex: 1 },
  explainText: { fontSize: 14, color: t.text, lineHeight: 21 },
  hint: { fontSize: 13, color: t.textMuted, marginTop: 16, textAlign: 'center' as const },
  bottomBar: { position: 'absolute' as const, bottom: 0, left: 0, right: 0, flexDirection: 'row' as const, gap: 10, padding: 12, paddingBottom: 16, backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.border },
  prevBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 2, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 10, backgroundColor: t.elevated },
  prevBtnText: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  disabledBtn: { opacity: 0.5 },
  disabledText: { color: t.textMuted },
  nextBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primary, paddingVertical: 13, borderRadius: 10 },
  finishBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.success, paddingVertical: 13, borderRadius: 10 },
  primaryBtn: { marginTop: 16, backgroundColor: t.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  primaryBtnText: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
  primaryBtnFlex: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primary, paddingVertical: 14, borderRadius: 12 },
  // Summary
  summaryCard: { backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border, padding: 20, alignItems: 'center' as const, marginBottom: 14 },
  summaryLabel: { fontSize: 11, fontWeight: '700' as const, color: t.warning, textTransform: 'uppercase' as const, letterSpacing: 0.5 },
  summaryTitle: { fontSize: 18, fontWeight: '700' as const, color: t.text, marginTop: 4, textAlign: 'center' as const },
  summaryScore: { fontSize: 38, fontWeight: '800' as const, color: t.text, marginTop: 8 },
  summarySub: { fontSize: 13, color: t.textSub, marginTop: 2 },
  actionsRow: { flexDirection: 'row' as const, gap: 10, marginBottom: 16 },
  retryBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.warningSoft, borderRadius: 12, paddingVertical: 14, borderWidth: 1, borderColor: t.warningBorder },
  retryBtnText: { fontSize: 15, fontWeight: '700' as const, color: t.warning },
  reviewCard: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 14, marginBottom: 10 },
  reviewMeta: { fontSize: 11, fontWeight: '700' as const, color: t.warning, marginBottom: 6 },
  reviewPassage: { fontSize: 12, color: t.textSub, lineHeight: 18, marginBottom: 6, fontStyle: 'italic' as const },
  reviewQuestion: { fontSize: 14, fontWeight: '600' as const, color: t.text, lineHeight: 21, marginBottom: 8 },
  reviewOption: { fontSize: 13, color: t.textSub, lineHeight: 20, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6 },
  reviewOptionCorrect: { backgroundColor: t.successSoft, color: t.success, fontWeight: '600' as const },
  reviewOptionWrong: { backgroundColor: t.dangerSoft, color: t.danger },
  reviewSkipped: { fontSize: 12, color: t.textMuted, fontStyle: 'italic' as const, marginTop: 4 },
  reviewExplain: { fontSize: 12, color: t.textSub, lineHeight: 18, marginTop: 8 },
});
