import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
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
import { param } from '@/lib/utils';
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

  const questions = resolved?.set.questions ?? [];
  const total = questions.length;

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => Array(total).fill(null));
  const [finished, setFinished] = useState(false);

  if (!resolved) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Aptitude Practice' }} />
        <View style={styles.center}>
          <Ionicons name="help-circle-outline" size={56} color="#9ca3af" />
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
              <Ionicons name="refresh" size={18} color="#d97706" />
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
                color={isCorrect ? '#059669' : '#b45309'}
              />
              <Text style={[styles.explainTitle, { color: isCorrect ? '#065f46' : '#92400e' }]}>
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
          <Ionicons name="chevron-back" size={20} color={safeIdx === 0 ? '#9ca3af' : '#374151'} />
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  error: { fontSize: 17, fontWeight: '600', color: '#374151', marginTop: 12, marginBottom: 8 },
  content: { padding: 16, paddingBottom: 110 },
  progressHeader: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  progressTrack: { height: 5, backgroundColor: '#e5e7eb', borderRadius: 3, overflow: 'hidden', marginBottom: 8 },
  progressFill: { height: '100%', backgroundColor: '#d97706', borderRadius: 3 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressText: { fontSize: 14, fontWeight: '700', color: '#111827' },
  progressCount: { fontSize: 12, fontWeight: '600', color: '#059669' },
  setTitle: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  passageBox: { backgroundColor: '#eff6ff', borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 4, borderLeftColor: '#2563eb' },
  passageLabel: { fontSize: 12, fontWeight: '700', color: '#2563eb', marginBottom: 4 },
  passageText: { fontSize: 14, color: '#1e3a8a', lineHeight: 21 },
  questionNumber: { fontSize: 12, fontWeight: '700', color: '#d97706', marginBottom: 6 },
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
  explainBox: { marginTop: 16, padding: 14, borderRadius: 10, borderWidth: 1 },
  explainCorrect: { backgroundColor: '#f0fdf4', borderColor: '#a7f3d0' },
  explainWrong: { backgroundColor: '#fef3c7', borderColor: '#fcd34d' },
  explainHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  explainTitle: { fontSize: 14, fontWeight: '700', flex: 1 },
  explainText: { fontSize: 14, color: '#374151', lineHeight: 21 },
  hint: { fontSize: 13, color: '#9ca3af', marginTop: 16, textAlign: 'center' },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', gap: 10, padding: 12, paddingBottom: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  prevBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 10, backgroundColor: '#f3f4f6' },
  prevBtnText: { fontSize: 15, fontWeight: '600', color: '#374151' },
  disabledBtn: { opacity: 0.5 },
  disabledText: { color: '#9ca3af' },
  nextBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#2563eb', paddingVertical: 13, borderRadius: 10 },
  finishBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#059669', paddingVertical: 13, borderRadius: 10 },
  primaryBtn: { marginTop: 16, backgroundColor: '#2563eb', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  primaryBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  primaryBtnFlex: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#2563eb', paddingVertical: 14, borderRadius: 12 },
  // Summary
  summaryCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e5e7eb', padding: 20, alignItems: 'center', marginBottom: 14 },
  summaryLabel: { fontSize: 11, fontWeight: '700', color: '#d97706', textTransform: 'uppercase', letterSpacing: 0.5 },
  summaryTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginTop: 4, textAlign: 'center' },
  summaryScore: { fontSize: 38, fontWeight: '800', color: '#111827', marginTop: 8 },
  summarySub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  retryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#fef3c7', borderRadius: 12, paddingVertical: 14, borderWidth: 1, borderColor: '#fde68a' },
  retryBtnText: { fontSize: 15, fontWeight: '700', color: '#b45309' },
  reviewCard: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', padding: 14, marginBottom: 10 },
  reviewMeta: { fontSize: 11, fontWeight: '700', color: '#d97706', marginBottom: 6 },
  reviewPassage: { fontSize: 12, color: '#4b5563', lineHeight: 18, marginBottom: 6, fontStyle: 'italic' },
  reviewQuestion: { fontSize: 14, fontWeight: '600', color: '#111827', lineHeight: 21, marginBottom: 8 },
  reviewOption: { fontSize: 13, color: '#4b5563', lineHeight: 20, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6 },
  reviewOptionCorrect: { backgroundColor: '#f0fdf4', color: '#065f46', fontWeight: '600' },
  reviewOptionWrong: { backgroundColor: '#fef2f2', color: '#b91c1c' },
  reviewSkipped: { fontSize: 12, color: '#9ca3af', fontStyle: 'italic', marginTop: 4 },
  reviewExplain: { fontSize: 12, color: '#4b5563', lineHeight: 18, marginTop: 8 },
});
