import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePreventRemove, useRouter } from 'expo-router';
import { ExamSection, ExamScore, computeExamScore } from '../lib/mock';
import { formatMarkValue } from '../lib/marks';
import type { Question } from '../lib/data';
import { openQuestionReport, type QuestionReportContext } from '../lib/reportQuestion';
import { shuffleExamSections } from '../lib/shuffle';
import { formatTime } from '../lib/utils';
import { ExamSectionResult } from '../lib/stats';
import { MockDraft, fontScaleMultiplier, useAppStore } from '../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../lib/theme';
import { createSectionTimerState, firstUnlockedSection, isSectionLocked, lockedFlags, remainingMs, snapshotSpentMs, type SectionTimerState } from '../lib/sectionTimers';

export interface ExamMeta {
  source: 'mock' | 'pyq';
  examId: string;
  sourceId: string;
  title: string;
}

interface ExamPlayerProps {
  durationSec: number;
  sections: ExamSection[];
  /** When set, each section has its own countdown and closes when it ends. */
  sectionDurationSec?: number;
  correctMark?: number;
  wrongMark?: number;
  resultNote?: string;
  /** Where the Home button goes in the result view. */
  homeRoute?: string;
  /** When set, each submitted attempt is recorded in exam history for Improve › Weak Areas. */
  examMeta?: ExamMeta;
  /** Optional mock draft id for automatic resume/autosave in MMKV. */
  draftId?: string;
  /** Optional saved draft to resume instead of starting fresh. */
  initialDraft?: MockDraft | null;
}

interface FlatQuestion {
  q: ExamSection['questions'][number];
  sectionIndex: number;
  sectionName: string;
}

function reportQuestion(question: Question, context: QuestionReportContext) {
  openQuestionReport(question, context).catch(() => {
    Alert.alert('Could not open link', 'Check your browser or internet connection and try again.');
  });
}

export function ExamPlayer({
  durationSec,
  sections: rawSections,
  sectionDurationSec,
  correctMark = 2,
  wrongMark = -0.5,
  resultNote,
  homeRoute = '/(tabs)/home',
  examMeta,
  draftId,
  initialDraft,
}: ExamPlayerProps) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const saveMockDraft = useAppStore(s => s.saveMockDraft);
  const clearMockDraft = useAppStore(s => s.clearMockDraft);
  const fontScale = useAppStore(s => s.fontScale);
  const scale = fontScaleMultiplier(fontScale);
  const fs = (base: number) => Math.round(base * scale * 10) / 10;

  const [sessionSections, setSessionSections] = useState<ExamSection[]>(() => {
    if (initialDraft && initialDraft.sections.length > 0) {
      return initialDraft.sections;
    }
    const { shuffleQuestions, shuffleOptions } = useAppStore.getState();
    return shuffleExamSections(rawSections, { shuffleQuestions, shuffleOptions });
  });
  const sections = sessionSections;

  const flat = useMemo<FlatQuestion[]>(
    () =>
      sections.flatMap((sec, si) =>
        sec.questions.map(q => ({ q, sectionIndex: si, sectionName: sec.name }))
      ),
    [sections]
  );
  const total = flat.length;

  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    initialDraft && initialDraft.answers.length === total ? initialDraft.answers : Array(total).fill(null)
  );
  const [marked, setMarked] = useState<boolean[]>(() =>
    initialDraft && initialDraft.marked.length === total ? initialDraft.marked : Array(total).fill(false)
  );
  const [idx, setIdx] = useState(() =>
    initialDraft ? Math.max(0, Math.min(total - 1, initialDraft.idx)) : 0
  );
  const [finished, setFinished] = useState(false);
  const [result, setResult] = useState<ExamScore | null>(null);
  const [finalSpentSec, setFinalSpentSec] = useState(0);
  const [finalQuestionTimesMs, setFinalQuestionTimesMs] = useState<number[]>([]);
  const [addedMistakesCount, setAddedMistakesCount] = useState(0);
  const [startedAt, setStartedAt] = useState(() =>
    initialDraft && initialDraft.startedAt > 0 ? initialDraft.startedAt : Date.now()
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [qEnteredAt, setQEnteredAt] = useState(() => Date.now());
  const [qBaseTimeMs, setQBaseTimeMs] = useState(() =>
    initialDraft?.questionTimesMs?.[Math.max(0, Math.min(total - 1, initialDraft.idx))] ?? 0
  );
  const [showReview, setShowReview] = useState(true);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'skipped'>('all');
  const submittedRef = useRef(false);
  const sectionLimitMs = sectionDurationSec && sectionDurationSec > 0 ? sectionDurationSec * 1000 : 0;
  const [sectionClocks, setSectionClocks] = useState<SectionTimerState>(() => {
    const state = createSectionTimerState(sections.length, initialDraft?.sectionSpentMs);
    const first = flat[Math.max(0, Math.min(total - 1, initialDraft?.idx ?? 0))]?.sectionIndex ?? 0;
    state.startedAt[first] = Date.now();
    return state;
  });
  const lockedSections =
    sectionLimitMs > 0 ? lockedFlags(sectionClocks, nowMs, sectionLimitMs) : sections.map(() => false);

  usePreventRemove(!finished && total > 0, ({ repeat }) => {
    Alert.alert(
      'Leave test?',
      draftId
        ? 'Your progress will be saved as a draft so you can resume later.'
        : 'Your answers will be lost and this attempt will not be scored.',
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
  const questionTimesRef = useRef<number[]>(
    initialDraft && Array.isArray(initialDraft.questionTimesMs) && initialDraft.questionTimesMs.length === total
      ? [...initialDraft.questionTimesMs]
      : Array(total).fill(0)
  );
  const qEnteredAtRef = useRef(qEnteredAt);
  const currentIdxRef = useRef(idx);

  const flushCurrentQuestionTime = useCallback((now: number) => {
    const i = currentIdxRef.current;
    if (i < 0 || i >= questionTimesRef.current.length) return;
    const delta = Math.max(0, now - qEnteredAtRef.current);
    questionTimesRef.current[i] = (questionTimesRef.current[i] ?? 0) + delta;
    qEnteredAtRef.current = now;
  }, []);

  const goToQuestion = useCallback(
    (nextIdx: number) => {
      const bounded = Math.max(0, Math.min(total - 1, nextIdx));
      if (bounded === currentIdxRef.current) return;
      const now = Date.now();
      if (sectionLimitMs > 0) {
        const si = flat[bounded]?.sectionIndex;
        if (si != null && isSectionLocked(sectionClocks, si, now, sectionLimitMs)) return;
      }
      setSectionClocks(prev => {
        const baseSpentMs = [...prev.baseSpentMs];
        const startedAt = [...prev.startedAt];
        const from = flat[currentIdxRef.current]?.sectionIndex;
        if (from != null && startedAt[from] != null) {
          baseSpentMs[from] += Math.max(0, now - startedAt[from]!);
          startedAt[from] = null;
        }
        const to = flat[bounded]?.sectionIndex;
        if (to != null && startedAt[to] == null) startedAt[to] = now;
        return { baseSpentMs, startedAt };
      });
      flushCurrentQuestionTime(now);
      currentIdxRef.current = bounded;
      setQBaseTimeMs(questionTimesRef.current[bounded] ?? 0);
      setQEnteredAt(now);
      setNowMs(now);
      setIdx(bounded);
    },
    [total, flat, sectionLimitMs, sectionClocks, flushCurrentQuestionTime]
  );

  // Autosave mock progress in its own MMKV key, flushing pending state on exit/unmount.
  const latestDraftRef = useRef<MockDraft | null>(null);
  useEffect(() => {
    if (!draftId || finished || total === 0) {
      latestDraftRef.current = null;
      return;
    }
    const draft: MockDraft = {
      mockId: draftId,
      title: examMeta?.title ?? 'Mock Test',
      sections,
      answers,
      marked,
      questionTimesMs: [...questionTimesRef.current],
      sectionSpentMs:
        sectionLimitMs > 0 ? snapshotSpentMs(sectionClocks, Date.now()) : undefined,
      idx,
      startedAt,
      durationSec,
      correctMark,
      wrongMark,
      savedAt: Date.now(),
    };
    latestDraftRef.current = draft;
    const t = setTimeout(() => {
      if (!submittedRef.current) saveMockDraft(draft);
    }, 250);
    return () => clearTimeout(t);
  }, [draftId, finished, total, sections, answers, marked, idx, startedAt, durationSec, sectionLimitMs, sectionClocks, correctMark, wrongMark, examMeta?.title, saveMockDraft]);

  useEffect(() => {
    return () => {
      if (draftId && !submittedRef.current && latestDraftRef.current) {
        flushCurrentQuestionTime(Date.now());
        saveMockDraft({
          ...latestDraftRef.current,
          questionTimesMs: [...questionTimesRef.current],
          savedAt: Date.now(),
        });
      }
    };
  }, [draftId, saveMockDraft, flushCurrentQuestionTime]);

  const sectionOffsets = useMemo(() => {
    const out: { id: string; name: string; index: number; startIdx: number; count: number }[] = [];
    let offset = 0;
    for (let si = 0; si < sections.length; si++) {
      const sec = sections[si];
      out.push({ id: sec.id, name: sec.name, index: si, startIdx: offset, count: sec.questions.length });
      offset += sec.questions.length;
    }
    return out;
  }, [sections]);

  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(timer);
  }, [finished]);

  const elapsed = Math.max(0, Math.floor((nowMs - startedAt) / 1000));
  const remaining = Math.max(0, durationSec - elapsed);
  const qElapsedSec = Math.max(0, Math.floor((qBaseTimeMs + Math.max(0, nowMs - qEnteredAt)) / 1000));

  const submit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const now = Date.now();
    flushCurrentQuestionTime(now);
    const snapshotTimes = [...questionTimesRef.current];
    const questions = flat.map(f => f.q);
    const score = computeExamScore(questions, answers, correctMark, wrongMark);
    const spent = Math.max(
      0,
      Math.min(durationSec, Math.floor((now - startedAt) / 1000))
    );

    // Send wrong bank questions (GA / English) straight to the SRS Mistakes queue.
    const wrongBankQids: string[] = [];
    for (let i = 0; i < questions.length; i++) {
      const a = answers[i];
      const q = questions[i];
      if (a !== null && a !== undefined && a !== q.answer && q.qid) {
        wrongBankQids.push(q.qid);
      }
    }
    if (wrongBankQids.length > 0) {
      useAppStore.getState().recordMistakes(wrongBankQids);
    }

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

    if (draftId) {
      clearMockDraft();
    }
    setFinalSpentSec(spent);
    setFinalQuestionTimesMs(snapshotTimes);
    setAddedMistakesCount(new Set(wrongBankQids).size);
    setResult(score);
    setFinished(true);
  }, [answers, flat, correctMark, wrongMark, sections, durationSec, startedAt, examMeta, draftId, clearMockDraft, flushCurrentQuestionTime]);

  useEffect(() => {
    if (!finished && total > 0 && remaining <= 0) {
      submit();
    }
  }, [finished, remaining, total, submit]);

  const safeIdx = total > 0 ? Math.min(idx, total - 1) : 0;
  const current = flat[safeIdx];
  const answeredCount = answers.filter(a => a !== null).length;
  const markedCount = marked.filter(Boolean).length;
  const currentSectionIndex = current?.sectionIndex ?? 0;
  const currentSectionLocked = lockedSections[currentSectionIndex] ?? false;
  const currentSectionRemainingSec =
    sectionLimitMs > 0
      ? Math.ceil(remainingMs(sectionClocks, currentSectionIndex, nowMs, sectionLimitMs) / 1000)
      : 0;

  const toggleMark = () => {
    if (finished || currentSectionLocked) return;
    setMarked(prev => {
      const next = [...prev];
      next[safeIdx] = !next[safeIdx];
      return next;
    });
  };

  const selectOption = (optionIndex: number) => {
    if (finished || currentSectionLocked) return;
    setAnswers(prev => {
      const next = [...prev];
      next[safeIdx] = optionIndex;
      return next;
    });
  };

  const clearResponse = () => {
    if (finished || currentSectionLocked) return;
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
    const { shuffleQuestions, shuffleOptions } = useAppStore.getState();
    const freshSections = shuffleExamSections(rawSections, { shuffleQuestions, shuffleOptions });
    setSessionSections(freshSections);
    setAnswers(Array(total).fill(null));
    setMarked(Array(total).fill(false));
    setIdx(0);
    setResult(null);
    setFinished(false);
    const now = Date.now();
    questionTimesRef.current = Array(total).fill(0);
    qEnteredAtRef.current = now;
    currentIdxRef.current = 0;
    setQBaseTimeMs(0);
    setQEnteredAt(now);
    setFinalSpentSec(0);
    setFinalQuestionTimesMs([]);
    setAddedMistakesCount(0);
    setStartedAt(now);
    setNowMs(now);
    setSectionClocks(() => {
      const state = createSectionTimerState(freshSections.length);
      state.startedAt[0] = now;
      return state;
    });
    setShowReview(true);
    setReviewFilter('all');
  };

  const sectionStats = useMemo(() => {
    if (!finished) return [];
    let offset = 0;
    return sections.map(sec => {
      const len = sec.questions.length;
      const ans = answers.slice(offset, offset + len);
      const secMs = finalQuestionTimesMs
        .slice(offset, offset + len)
        .reduce((acc, ms) => acc + (ms || 0), 0);
      offset += len;
      return {
        name: sec.name,
        score: computeExamScore(sec.questions, ans, correctMark, wrongMark),
        avgSecPerQ: len > 0 ? Math.round(secMs / len / 1000) : 0,
      };
    });
  }, [finished, sections, answers, correctMark, wrongMark, finalQuestionTimesMs]);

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
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.resultContent}>
        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>Your Score</Text>
          <Text style={styles.scoreValue}>
            {result.score}
            <Text style={styles.scoreMax}> / {result.maxScore}</Text>
          </Text>
          <Text style={styles.scoreSub}>
            {result.correct} correct · {result.wrong} wrong · {result.unattempted} unattempted · Time {formatTime(finalSpentSec)}
          </Text>
          {addedMistakesCount > 0 ? (
            <Text style={styles.srsSyncNote}>
              {addedMistakesCount} wrong GA/English question{addedMistakesCount === 1 ? '' : 's'} added to SRS Mistakes
            </Text>
          ) : null}
          <View style={styles.scoreStatsRow}>
            <View style={styles.scoreStat}>
              <Text style={[styles.scoreStatValue, { color: theme.success }]}>{result.correct}</Text>
              <Text style={styles.scoreStatLabel}>Correct (+{formatMarkValue(correctMark)})</Text>
            </View>
            <View style={styles.scoreStat}>
              <Text style={[styles.scoreStatValue, { color: theme.danger }]}>{result.wrong}</Text>
              <Text style={styles.scoreStatLabel}>Wrong ({formatMarkValue(wrongMark)})</Text>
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
              <Text style={styles.sectionRowScore}>
                {s.score.score} / {s.score.maxScore}
                {s.avgSecPerQ > 0 ? `  ·  ${s.avgSecPerQ}s/Q` : ''}
              </Text>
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

        {showReview && (
          <>
            <View style={styles.reviewFilters}>
              {(
                [
                  { id: 'all', label: `All (${total})` },
                  { id: 'wrong', label: `Wrong (${result.wrong})` },
                  { id: 'skipped', label: `Skipped (${result.unattempted})` },
                ] as const
              ).map(f => {
                const active = reviewFilter === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    style={[styles.reviewFilterBtn, active && styles.reviewFilterBtnActive]}
                    onPress={() => setReviewFilter(f.id)}
                  >
                    <Text style={[styles.reviewFilterText, active && styles.reviewFilterTextActive]}>
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {(() => {
              const items = flat
                .map((f, i) => ({ f, i, userAns: answers[i] }))
                .filter(({ f, userAns }) => {
                  if (reviewFilter === 'wrong') return userAns !== null && userAns !== f.q.answer;
                  if (reviewFilter === 'skipped') return userAns === null;
                  return true;
                });
              if (items.length === 0) {
                return (
                  <Text style={styles.reviewEmpty}>
                    {reviewFilter === 'wrong'
                      ? 'No wrong answers in this attempt.'
                      : 'No skipped questions in this attempt.'}
                  </Text>
                );
              }
              return items.map(({ f, i, userAns }) => {
                const q = f.q;
                const qSec = Math.round((finalQuestionTimesMs[i] ?? 0) / 1000);
                const slow = qSec >= 90;
                return (
                  <View key={i} style={styles.reviewCard}>
                    <View style={styles.reviewMetaRow}>
                      <Text style={styles.reviewMeta}>
                        Q{i + 1} · {f.sectionName}
                      </Text>
                      <View style={styles.reviewMetaRight}>
                        <TouchableOpacity
                          style={styles.reviewReportBtn}
                          onPress={() =>
                            reportQuestion(q, {
                              source: examMeta?.title ?? 'Exam',
                              examId: examMeta?.examId,
                              qid: q.qid,
                              index: i,
                            })
                          }
                          accessibilityLabel="Report this question"
                        >
                          <Ionicons name="flag-outline" size={12} color={theme.textMuted} />
                          <Text style={styles.reviewReportText}>Report</Text>
                        </TouchableOpacity>
                        <Text style={[styles.reviewTimeBadge, slow && styles.reviewTimeSlow]}>
                          {formatTime(qSec)}
                        </Text>
                      </View>
                    </View>
                    {q.passage ? (
                      <View style={styles.reviewPassage}>
                        <Text style={[styles.reviewPassageText, { fontSize: fs(12), lineHeight: fs(18) }]} numberOfLines={6}>{q.passage}</Text>
                      </View>
                    ) : null}
                    <Text style={[styles.reviewQuestion, { fontSize: fs(14), lineHeight: fs(21) }]}>{q.q}</Text>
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
                              { fontSize: fs(13), lineHeight: fs(19) },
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
                    {q.explain ? <Text style={[styles.reviewExplain, { fontSize: fs(12), lineHeight: fs(18) }]}>{q.explain}</Text> : null}
                  </View>
                );
              });
            })()}
          </>
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    );
  }

  // -------------------------------------------------------------------------
  // Active exam view
  // -------------------------------------------------------------------------
  const userAnswer = answers[safeIdx];
  const lowTime = remaining <= 300;
  const lowSectionTime = sectionLimitMs > 0 && !currentSectionLocked && currentSectionRemainingSec <= 60;
  const isLast = safeIdx === total - 1;

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.topRow}>
          <Text style={styles.sectionName} numberOfLines={1}>{current.sectionName}</Text>
          <View style={styles.timersWrap}>
            <View style={styles.qTimerPill}>
              <Text style={styles.qTimerText}>Q {formatTime(qElapsedSec)}</Text>
            </View>
            {sectionLimitMs > 0 && (
              <View style={[styles.timerPill, (currentSectionLocked || lowSectionTime) && styles.timerPillLow]}>
                <Ionicons
                  name={currentSectionLocked ? 'lock-closed' : 'hourglass-outline'}
                  size={15}
                  color={currentSectionLocked || lowSectionTime ? theme.danger : theme.primary}
                />
                <Text style={[styles.timerText, (currentSectionLocked || lowSectionTime) && styles.timerTextLow]}>
                  {currentSectionLocked ? 'Locked' : formatTime(currentSectionRemainingSec)}
                </Text>
              </View>
            )}
            <View style={[styles.timerPill, lowTime && styles.timerPillLow]}>
              <Ionicons name="timer-outline" size={15} color={lowTime ? theme.danger : theme.primary} />
              <Text style={[styles.timerText, lowTime && styles.timerTextLow]}>{formatTime(remaining)}</Text>
            </View>
          </View>
        </View>
        <View style={styles.topSubRow}>
          <Text style={styles.counter}>
            Q{safeIdx + 1}/{total} · Elapsed {formatTime(elapsed)}
          </Text>
          <Text style={styles.answeredText}>
            {answeredCount} answered{markedCount > 0 ? ` · ${markedCount} marked` : ''}
          </Text>
        </View>
        {sectionOffsets.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sectionTabs}>
            {sectionOffsets.map(sec => {
              const active = sec.index === current.sectionIndex;
              const locked = lockedSections[sec.index] ?? false;
              return (
                <TouchableOpacity
                  key={sec.id}
                  style={[styles.sectionTab, active && styles.sectionTabActive, locked && styles.sectionTabLocked]}
                  onPress={() => goToQuestion(sec.startIdx)}
                  disabled={locked}
                >
                  {locked ? <Ionicons name="lock-closed" size={10} color={theme.textMuted} /> : null}
                  <Text
                    style={[
                      styles.sectionTabText,
                      active && styles.sectionTabTextActive,
                      locked && styles.sectionTabTextLocked,
                    ]}
                    numberOfLines={1}
                  >
                    {sec.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.palette}>
          {flat.map((f, i) => {
            const isCurrent = i === safeIdx;
            const isAnswered = answers[i] !== null;
            const isMarked = marked[i];
            const isLocked = lockedSections[f.sectionIndex] ?? false;
            return (
              <TouchableOpacity
                key={i}
                style={[
                  styles.paletteChip,
                  isAnswered && styles.paletteChipAnswered,
                  isMarked && styles.paletteChipMarked,
                  isCurrent && styles.paletteChipCurrent,
                  isLocked && styles.paletteChipLocked,
                ]}
                onPress={() => goToQuestion(i)}
                disabled={isLocked}
              >
                <Text
                  style={[
                    styles.paletteChipText,
                    isAnswered && styles.paletteChipTextAnswered,
                    isMarked && styles.paletteChipTextMarked,
                    isCurrent && styles.paletteChipTextCurrent,
                  ]}
                >
                  {i + 1}
                </Text>
                {isMarked && !isCurrent && <View style={styles.markedDot} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView key={safeIdx} contentContainerStyle={styles.content}>
        {currentSectionLocked ? (
          <View style={styles.lockBox}>
            <Ionicons name="lock-closed" size={22} color={theme.danger} />
            <Text style={styles.lockTitle}>Section time is over</Text>
            <Text style={styles.lockSub}>
              This subject has closed. Your answers in it are locked.
            </Text>
            {firstUnlockedSection(lockedSections, currentSectionIndex) !== null ? (
              <TouchableOpacity
                style={styles.lockBtn}
                onPress={() => {
                  const next = firstUnlockedSection(lockedSections, currentSectionIndex);
                  if (next !== null) goToQuestion(sectionOffsets[next]?.startIdx ?? 0);
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.lockBtnText}>Go to next section</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
        {current.q.passage ? (
          <View style={styles.passageBox}>
            <Text style={styles.passageLabel}>Passage</Text>
            <Text style={[styles.passageText, { fontSize: fs(14), lineHeight: fs(21) }]}>{current.q.passage}</Text>
          </View>
        ) : null}
        <View style={styles.questionHeaderRow}>
          <Text style={styles.questionNumber}>
            Q{safeIdx + 1} · {current.sectionName}
          </Text>
          <TouchableOpacity
            style={styles.reportBtn}
            onPress={() =>
              reportQuestion(current.q, {
                source: examMeta?.title ?? 'Exam',
                examId: examMeta?.examId,
                qid: current.q.qid,
                index: safeIdx,
              })
            }
            accessibilityLabel="Report this question"
          >
            <Ionicons name="flag-outline" size={13} color={theme.textMuted} />
            <Text style={styles.reportText}>Report</Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.questionText, { fontSize: fs(16), lineHeight: fs(24) }]}>{current.q.q}</Text>
        <View style={styles.options}>
          {current.q.options.map((opt, i) => {
            const selected = userAnswer === i;
            return (
              <TouchableOpacity
                key={i}
                activeOpacity={0.8}
                style={[styles.option, selected && styles.optionSelected, currentSectionLocked && styles.optionDisabled]}
                onPress={() => selectOption(i)}
              >
                <View style={[styles.optionMarker, selected && styles.optionMarkerSelected]}>
                  <Text style={[styles.optionMarkerText, selected && styles.optionMarkerTextSelected]}>
                    {String.fromCharCode(65 + i)}
                  </Text>
                </View>
                <Text style={[styles.optionText, { fontSize: fs(15), lineHeight: fs(21) }, selected && styles.optionTextSelected]}>{opt}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.markingNote}>
          Marking: +{formatMarkValue(correctMark)} correct · {formatMarkValue(wrongMark)} wrong · 0 unattempted
        </Text>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.clearBtn} onPress={clearResponse} disabled={userAnswer === null}>
          <Text style={[styles.clearBtnText, userAnswer === null && styles.clearBtnTextDisabled]}>Clear</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.markBtn, marked[safeIdx] && styles.markBtnActive]}
          onPress={toggleMark}
        >
          <Ionicons
            name={marked[safeIdx] ? 'flag' : 'flag-outline'}
            size={16}
            color={marked[safeIdx] ? theme.purple : theme.textSub}
          />
          <Text style={[styles.markBtnText, marked[safeIdx] && styles.markBtnTextActive]}>
            {marked[safeIdx] ? 'Marked' : 'Mark'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.navBtn, safeIdx === 0 && styles.navBtnDisabled]}
          onPress={() => goToQuestion(safeIdx - 1)}
          disabled={safeIdx === 0}
        >
          <Ionicons name="chevron-back" size={20} color={safeIdx === 0 ? theme.textMuted : theme.text} />
        </TouchableOpacity>
        {isLast ? (
          <TouchableOpacity style={styles.submitBtn} onPress={askSubmit}>
            <Text style={styles.submitBtnText}>Submit Test</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.submitBtn} onPress={() => goToQuestion(safeIdx + 1)}>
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
  timersWrap: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  qTimerPill: { backgroundColor: t.elevated, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  qTimerText: { fontSize: 12, fontWeight: '700' as const, color: t.textSub, fontVariant: ['tabular-nums' as const] },
  timerPill: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, backgroundColor: t.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  timerPillLow: { backgroundColor: t.dangerSoft },
  timerText: { fontSize: 14, fontWeight: '700' as const, color: t.primary, fontVariant: ['tabular-nums' as const] },
  timerTextLow: { color: t.danger },
  topSubRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, paddingHorizontal: 16, marginTop: 4 },
  counter: { fontSize: 12, color: t.textSub, fontWeight: '600' as const },
  answeredText: { fontSize: 12, color: t.success, fontWeight: '600' as const },
  sectionTabs: { paddingHorizontal: 16, paddingTop: 8, gap: 6 },
  sectionTab: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: t.elevated, borderWidth: 1, borderColor: t.border },
  sectionTabActive: { backgroundColor: t.primarySoft, borderColor: t.primaryBorder },
  sectionTabLocked: { opacity: 0.55, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 3 },
  sectionTabText: { fontSize: 11, fontWeight: '600' as const, color: t.textSub, maxWidth: 130 },
  sectionTabTextActive: { color: t.primary, fontWeight: '700' as const },
  sectionTabTextLocked: { color: t.textMuted },
  paletteChipLocked: { opacity: 0.35 },
  lockBox: { backgroundColor: t.dangerSoft, borderRadius: 12, borderWidth: 1, borderColor: t.dangerBorder, padding: 14, marginBottom: 12, alignItems: 'center' as const },
  lockTitle: { fontSize: 15, fontWeight: '700' as const, color: t.danger, marginTop: 6 },
  lockSub: { fontSize: 12, color: t.textSub, textAlign: 'center' as const, marginTop: 3 },
  lockBtn: { backgroundColor: t.danger, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9, marginTop: 10 },
  lockBtnText: { fontSize: 13, fontWeight: '700' as const, color: '#fff' },
  optionDisabled: { opacity: 0.5 },
  palette: { paddingHorizontal: 16, paddingTop: 8, gap: 6 },
  paletteChip: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, alignItems: 'center' as const, justifyContent: 'center' as const },
  paletteChipAnswered: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  paletteChipMarked: { backgroundColor: t.purpleSoft, borderColor: t.purple },
  paletteChipCurrent: { backgroundColor: t.primary, borderColor: t.primary },
  paletteChipText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  paletteChipTextAnswered: { color: t.success },
  paletteChipTextMarked: { color: t.purple, fontWeight: '700' as const },
  paletteChipTextCurrent: { color: '#fff' },
  markedDot: { position: 'absolute' as const, top: 2, right: 2, width: 5, height: 5, borderRadius: 3, backgroundColor: t.purple },
  content: { padding: 16, paddingBottom: 110 },
  passageBox: { backgroundColor: t.primarySoft, borderRadius: 10, padding: 12, marginBottom: 14, borderLeftWidth: 4, borderLeftColor: t.primary },
  passageLabel: { fontSize: 12, fontWeight: '700' as const, color: t.primary, marginBottom: 4 },
  passageText: { fontSize: 14, color: t.primaryText, lineHeight: 21 },
  questionHeaderRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, marginBottom: 6 },
  questionNumber: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  reportBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: t.elevated, borderWidth: 1, borderColor: t.border },
  reportText: { fontSize: 11, fontWeight: '600' as const, color: t.textMuted },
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
  markBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 10, backgroundColor: t.elevated, borderWidth: 1, borderColor: t.border },
  markBtnActive: { backgroundColor: t.purpleSoft, borderColor: t.purple },
  markBtnText: { fontSize: 13, fontWeight: '600' as const, color: t.textSub },
  markBtnTextActive: { color: t.purple },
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
  srsSyncNote: { fontSize: 12, color: '#e0f2fe', marginTop: 8, fontWeight: '600' as const },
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
  reviewFilters: { flexDirection: 'row' as const, gap: 8, marginBottom: 12 },
  reviewFilterBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: t.elevated, borderWidth: 1, borderColor: t.border, alignItems: 'center' as const },
  reviewFilterBtnActive: { backgroundColor: t.primarySoft, borderColor: t.primaryBorder },
  reviewFilterText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  reviewFilterTextActive: { color: t.primary, fontWeight: '700' as const },
  reviewEmpty: { textAlign: 'center' as const, color: t.textMuted, fontSize: 13, paddingVertical: 24 },
  reviewCard: { backgroundColor: t.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: t.border, marginBottom: 12 },
  reviewMetaRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginBottom: 6 },
  reviewMeta: { fontSize: 11, fontWeight: '700' as const, color: t.primary },
  reviewMetaRight: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  reviewReportBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8, backgroundColor: t.elevated, borderWidth: 1, borderColor: t.border },
  reviewReportText: { fontSize: 10, fontWeight: '600' as const, color: t.textMuted },
  reviewTimeBadge: { fontSize: 11, fontWeight: '700' as const, color: t.textSub, backgroundColor: t.elevated, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, fontVariant: ['tabular-nums' as const] },
  reviewTimeSlow: { color: t.warning, backgroundColor: t.warningSoft },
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
