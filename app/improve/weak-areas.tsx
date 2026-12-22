import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { rankWeakChapters, rankWeakSections, WeakChapter } from '../../lib/stats';
import {
  AptitudeSet,
  getAptitudeChapter,
  getChapter,
  makeQid,
  Question,
} from '../../lib/data';

function accuracyColor(acc: number | null): string {
  if (acc === null) return '#6b7280';
  if (acc >= 75) return '#059669';
  if (acc >= 50) return '#d97706';
  return '#dc2626';
}

function coverageWidth(coverage: number): `${number}%` {
  const pct = Math.max(0, Math.min(100, Math.round(coverage * 100)));
  return `${pct}%`;
}

interface DrillEntry {
  question: Question;
  qid: string | null;
}

/** Lazy view over one weak chapter's questions; aptitude sets load only when read. */
interface ChapterQuestionSource {
  length: number;
  get(index: number): DrillEntry | null;
}

function chapterQuestionSource(wc: WeakChapter): ChapterQuestionSource | null {
  if (wc.kind === 'bank') {
    const chapter = getChapter(wc.topicId, wc.chapterId);
    if (!chapter) return null;
    const questions = chapter.questions;
    return {
      length: questions.length,
      get: i => {
        const question = questions[i];
        return question ? { question, qid: makeQid(wc.topicId, wc.chapterId, i) } : null;
      },
    };
  }
  const chapter = getAptitudeChapter(wc.topicId, wc.chapterId);
  if (!chapter) return null;
  const sets: AptitudeSet[] = [];
  const starts: number[] = [];
  let total = 0;
  const addSet = (set: AptitudeSet) => {
    const count =
      typeof set.questionCount === 'number' && set.questionCount >= 0
        ? set.questionCount
        : set.questions.length;
    if (count <= 0) return;
    sets.push(set);
    starts.push(total);
    total += count;
  };
  for (const type of chapter.types) {
    for (const set of type.sets) addSet(set);
    for (const level of type.levels) for (const set of level.sets) addSet(set);
  }
  return {
    length: total,
    get: i => {
      if (i < 0 || i >= total) return null;
      let lo = 0;
      let hi = sets.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (starts[mid] <= i) lo = mid;
        else hi = mid - 1;
      }
      const question = sets[lo].questions[i - starts[lo]];
      return question ? { question, qid: null } : null;
    },
  };
}

export default function WeakAreasScreen() {
  const router = useRouter();
  const chapterStats = useAppStore(s => s.chapterStats);
  const mistakes = useAppStore(s => s.mistakes);
  const examHistory = useAppStore(s => s.examHistory);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const startCustomQuiz = useAppStore(s => s.startCustomQuiz);
  const [showAllChapters, setShowAllChapters] = useState(false);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const allChapters = useMemo(() => {
    const ranked = rankWeakChapters({ chapterStats, mistakes }, 30);
    return activeExam === 'rrb_ntpc_sm' ? ranked.filter(c => c.topicId !== 'english') : ranked;
  }, [chapterStats, mistakes, activeExam]);
  const sections = useMemo(() => {
    const ranked = rankWeakSections(examHistory, 10);
    return activeExam === 'rrb_ntpc_sm' ? ranked.filter(s => s.id !== 'english') : ranked;
  }, [examHistory, activeExam]);

  const visibleChapters = showAllChapters ? allChapters : allChapters.slice(0, 5);
  const visibleSections = sections.slice(0, 5);
  const top3 = allChapters.slice(0, 3);
  const hasData = allChapters.length > 0 || sections.length > 0;

  const startSmartDrill = () => {
    if (top3.length === 0) return;
    const sources = top3
      .map(chapterQuestionSource)
      .filter((s): s is ChapterQuestionSource => s !== null && s.length > 0);
    const total = sources.reduce((sum, s) => sum + s.length, 0);
    if (total === 0) {
      Alert.alert('Nothing to drill yet', 'Open a chapter and practise a few questions first.');
      return;
    }
    const entryAt = (pos: number): DrillEntry | null => {
      let offset = pos;
      for (const source of sources) {
        if (offset < source.length) return source.get(offset);
        offset -= source.length;
      }
      return null;
    };
    const count = Math.min(10, total);
    const step = Math.max(1, Math.floor(total / count));
    const picked: DrillEntry[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < count && picked.length < count; i++) {
      const base = (i * step) % total;
      // Walk forward from the strided position if it repeats a question text.
      for (let attempt = 0; attempt < total; attempt++) {
        const entry = entryAt((base + attempt) % total);
        if (!entry || seen.has(entry.question.q)) continue;
        seen.add(entry.question.q);
        picked.push(entry);
        break;
      }
    }
    if (picked.length === 0) return;
    startCustomQuiz({
      mode: 'smart',
      label: 'Smart Drill · Weak Areas',
      questions: picked.map(p => p.question),
      qids: picked.map(p => p.qid),
      timeLimitSec: null,
    });
    router.push('/quiz/custom');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.noteBox}>
        <Ionicons name="information-circle-outline" size={18} color={theme.primaryText} />
        <Text style={styles.noteText}>
          Ranked from your own answers using accuracy, saved mistakes, recency and chapter coverage.
          Removed mistakes stop counting immediately.
        </Text>
      </View>

      {!hasData ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="bar-chart-outline" size={34} color={theme.primary} />
          </View>
          <Text style={styles.emptyTitle}>Not enough practice data yet</Text>
          <Text style={styles.emptyText}>
            Weak areas appear after you answer questions in a practice set, quiz, aptitude set or
            mock test. We will not guess — no history means no ranking.
          </Text>
          <View style={styles.emptyActions}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => router.push('/quiz/daily')}
              activeOpacity={0.85}
            >
              <Ionicons name="calendar" size={18} color="#fff" />
              <Text style={styles.primaryBtnText}>Take Daily Quiz</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() =>
                router.push(activeExam === 'rrb_ntpc_sm' ? '/mock/rrb-cbt1-1' : '/mock/mock-1')
              }
              activeOpacity={0.85}
            >
              <Ionicons name="timer-outline" size={18} color={theme.primary} />
              <Text style={styles.secondaryBtnText}>
                {activeExam === 'rrb_ntpc_sm' ? 'Try RRB CBT-1 Mock' : 'Try a Quick Mock'}
              </Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            onPress={() =>
              router.push(activeExam === 'rrb_ntpc_sm' ? '/mock/rrb-cbt2-sm-1' : '/mock/mock-full-1')
            }
            activeOpacity={0.8}
          >
            <Text style={styles.linkText}>
              {activeExam === 'rrb_ntpc_sm'
                ? 'or start Station Master CBT-2 Mock (120 Q) →'
                : 'or start the 100-question Full Mock →'}
            </Text>
          </TouchableOpacity>
          <View style={styles.measureBox}>
            <Text style={styles.measureTitle}>What gets measured</Text>
            <Text style={styles.measureText}>• Accuracy from practice quizzes and aptitude sets</Text>
            <Text style={styles.measureText}>• Mistakes from questions you got wrong</Text>
            <Text style={styles.measureText}>• How recently and how fully you practised a chapter</Text>
            <Text style={styles.measureText}>• Section scores from mocks and PYQ papers</Text>
          </View>
        </View>
      ) : (
        <>
          {top3.length > 0 && (
            <View style={styles.drillCard}>
              <View style={styles.drillHeader}>
                <View style={styles.drillIcon}>
                  <Ionicons name="flash" size={22} color="#0f766e" />
                </View>
                <View style={styles.drillHeaderText}>
                  <Text style={styles.drillTitle}>Smart Drill · 10 questions</Text>
                  <Text style={styles.drillSub}>
                    Mixed from your top {top3.length} weak chapter{top3.length === 1 ? '' : 's'}
                  </Text>
                </View>
              </View>
              <Text style={styles.drillList} numberOfLines={2}>
                {top3.map(c => c.chapterName).join(' · ')}
              </Text>
              <TouchableOpacity
                style={styles.drillBtn}
                onPress={startSmartDrill}
                activeOpacity={0.85}
              >
                <Ionicons name="play" size={16} color="#0f766e" />
                <Text style={styles.drillBtnText}>Start Smart Drill</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Weakest Chapters</Text>
            {allChapters.length > 0 && (
              <Text style={styles.sectionCount}>{allChapters.length} tracked</Text>
            )}
          </View>

          {allChapters.length === 0 ? (
            <View style={styles.hintCard}>
              <Ionicons name="book-outline" size={22} color={theme.primary} />
              <Text style={styles.hintTitle}>No chapter-wise data yet</Text>
              <Text style={styles.hintText}>
                Answer a few practice or aptitude questions and chapter-wise weak areas will appear
                here.
              </Text>
              <TouchableOpacity
                style={styles.smallPrimary}
                onPress={() => router.push('/(tabs)/topics')}
                activeOpacity={0.85}
              >
                <Text style={styles.smallPrimaryText}>Practice GK Topics</Text>
              </TouchableOpacity>
            </View>
          ) : (
            visibleChapters.map((wc, idx) => (
              <View key={wc.key} style={styles.chapterCard}>
                <View style={styles.chapterTop}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>{idx + 1}</Text>
                  </View>
                  <View style={styles.chapterTitleWrap}>
                    <Text style={styles.chapterName}>{wc.chapterName}</Text>
                    <Text style={styles.chapterTopic}>
                      {wc.topicName}
                      {wc.kind === 'aptitude' ? ' · Aptitude' : ''}
                    </Text>
                  </View>
                  <View style={styles.accuracyBox}>
                    <Text style={[styles.accuracyValue, { color: accuracyColor(wc.accuracy) }]}>
                      {wc.accuracy === null ? '—' : `${wc.accuracy}%`}
                    </Text>
                    <Text style={styles.accuracyLabel}>
                      {wc.accuracy === null ? 'no attempts' : 'accuracy'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.chapterMeta}>
                  {wc.attempts} attempt{wc.attempts === 1 ? '' : 's'} · {wc.mistakeCount} mistake
                  {wc.mistakeCount === 1 ? '' : 's'} · covered {Math.round(wc.coverage * 100)}% of{' '}
                  {wc.totalQuestions}
                </Text>
                <View style={styles.coverageTrack}>
                  <View style={[styles.coverageFill, { width: coverageWidth(wc.coverage) }]} />
                </View>

                {wc.reasons.length > 0 && (
                  <View style={styles.chipRow}>
                    {wc.reasons.map(reason => (
                      <View key={reason} style={styles.chip}>
                        <Text style={styles.chipText}>{reason}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <TouchableOpacity
                  style={styles.practiceBtn}
                  onPress={() => router.push(wc.route as any)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.practiceBtnText}>Practice this chapter</Text>
                  <Ionicons name="arrow-forward" size={15} color={theme.primary} />
                </TouchableOpacity>
              </View>
            ))
          )}

          {allChapters.length > 5 && (
            <TouchableOpacity
              style={styles.showAllBtn}
              onPress={() => setShowAllChapters(v => !v)}
              activeOpacity={0.8}
            >
              <Text style={styles.showAllText}>
                {showAllChapters ? 'Show fewer' : `Show all ${allChapters.length} chapters`}
              </Text>
              <Ionicons
                name={showAllChapters ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={theme.primary}
              />
            </TouchableOpacity>
          )}

          <View style={[styles.sectionHeader, styles.sectionHeaderSpaced]}>
            <Text style={styles.sectionTitle}>Weakest Sections</Text>
            {sections.length > 0 && <Text style={styles.sectionCount}>From mocks & PYQ</Text>}
          </View>

          {sections.length === 0 ? (
            <View style={styles.hintCard}>
              <Ionicons name="reader-outline" size={22} color={theme.primary} />
              <Text style={styles.hintTitle}>No mock or PYQ attempts yet</Text>
              <Text style={styles.hintText}>
                Take the 100-question Full Mock or a PYQ paper once — section-wise accuracy and
                average score will appear here.
              </Text>
              <View style={styles.hintActions}>
                <TouchableOpacity
                  style={styles.smallPrimary}
                  onPress={() => router.push('/mock/mock-full-1')}
                  activeOpacity={0.85}
                >
                  <Text style={styles.smallPrimaryText}>Start Full Mock</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.smallSecondary}
                  onPress={() => router.push('/study/pyq')}
                  activeOpacity={0.85}
                >
                  <Text style={styles.smallSecondaryText}>PYQ Papers</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              {visibleSections.map(sec => (
                <View key={sec.key} style={styles.sectionCard}>
                  <View style={styles.chapterTop}>
                    <View style={styles.sectionIcon}>
                      <Ionicons name="layers-outline" size={18} color="#7c3aed" />
                    </View>
                    <View style={styles.chapterTitleWrap}>
                      <Text style={styles.chapterName}>{sec.name}</Text>
                      <Text style={styles.chapterTopic}>
                        {sec.tests} test{sec.tests === 1 ? '' : 's'} · {sec.questions} questions
                      </Text>
                    </View>
                    <View style={styles.accuracyBox}>
                      <Text
                        style={[
                          styles.accuracyValue,
                          {
                            color:
                              sec.avgScorePct >= 70
                                ? '#059669'
                                : sec.avgScorePct >= 50
                                  ? '#d97706'
                                  : '#dc2626',
                          },
                        ]}
                      >
                        {sec.avgScorePct}%
                      </Text>
                      <Text style={styles.accuracyLabel}>avg score</Text>
                    </View>
                  </View>
                  <View style={styles.coverageTrack}>
                    <View
                      style={[
                        styles.coverageFill,
                        styles.sectionFill,
                        { width: `${Math.max(0, Math.min(100, sec.avgScorePct))}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.chapterMeta}>
                    Accuracy {sec.accuracy}% · {sec.correct} correct · {sec.wrong} wrong
                    {sec.unattempted > 0 ? ` · ${sec.unattempted} unattempted` : ''}
                  </Text>
                  {sec.reasons.length > 0 && (
                    <View style={styles.chipRow}>
                      {sec.reasons.map(reason => (
                        <View key={reason} style={styles.chip}>
                          <Text style={styles.chipText}>{reason}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ))}
              {sections.length > 5 && (
                <Text style={styles.moreNote}>
                  Showing top 5 of {sections.length} sections.
                </Text>
              )}
            </>
          )}
        </>
      )}

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  noteBox: {
    flexDirection: 'row' as const,
    gap: 8,
    backgroundColor: t.primarySoft,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: t.primaryBorder,
    padding: 12,
    marginBottom: 14,
  },
  noteText: { flex: 1, fontSize: 12, color: t.primaryText, lineHeight: 18 },
  emptyCard: {
    backgroundColor: t.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.border,
    padding: 20,
    alignItems: 'center' as const,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: t.primarySoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700' as const, color: t.text, textAlign: 'center' as const },
  emptyText: {
    fontSize: 13,
    color: t.textSub,
    lineHeight: 20,
    textAlign: 'center' as const,
    marginTop: 6,
    marginBottom: 16,
  },
  emptyActions: { flexDirection: 'row' as const, gap: 10, alignSelf: 'stretch' as const },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    backgroundColor: t.primary,
    borderRadius: 10,
    paddingVertical: 12,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700' as const, color: '#fff' },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    backgroundColor: t.primarySoft,
    borderRadius: 10,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: t.primaryBorder,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700' as const, color: t.primary },
  linkText: { fontSize: 13, fontWeight: '600' as const, color: t.primary, marginTop: 14 },
  measureBox: {
    alignSelf: 'stretch' as const,
    backgroundColor: t.bg,
    borderRadius: 12,
    padding: 12,
    marginTop: 18,
    borderWidth: 1,
    borderColor: t.border,
  },
  measureTitle: { fontSize: 13, fontWeight: '700' as const, color: t.text, marginBottom: 6 },
  measureText: { fontSize: 12, color: t.textSub, lineHeight: 19 },
  drillCard: { backgroundColor: '#0f766e', borderRadius: 16, padding: 16, marginBottom: 16 },
  drillHeader: { flexDirection: 'row' as const, alignItems: 'center' as const },
  drillIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: 12,
  },
  drillHeaderText: { flex: 1 },
  drillTitle: { fontSize: 17, fontWeight: '700' as const, color: '#fff' },
  drillSub: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  drillList: { fontSize: 13, color: '#ccfbf1', marginTop: 10, lineHeight: 19 },
  drillBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingVertical: 11,
    marginTop: 12,
  },
  drillBtnText: { fontSize: 15, fontWeight: '700' as const, color: '#0f766e' },
  sectionHeader: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 10,
  },
  sectionHeaderSpaced: { marginTop: 20 },
  sectionTitle: { fontSize: 17, fontWeight: '700' as const, color: t.text },
  sectionCount: { fontSize: 12, color: t.textSub, fontWeight: '600' as const },
  chapterCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 14,
    marginBottom: 10,
  },
  sectionCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 14,
    marginBottom: 10,
  },
  chapterTop: { flexDirection: 'row' as const, alignItems: 'center' as const },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: t.dangerSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: 10,
  },
  rankText: { fontSize: 13, fontWeight: '800' as const, color: t.danger },
  sectionIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: t.purpleSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: 10,
  },
  chapterTitleWrap: { flex: 1, marginRight: 8 },
  chapterName: { fontSize: 15, fontWeight: '700' as const, color: t.text, lineHeight: 20 },
  chapterTopic: { fontSize: 12, color: t.textSub, marginTop: 2 },
  accuracyBox: { alignItems: 'flex-end' as const, minWidth: 62 },
  accuracyValue: { fontSize: 18, fontWeight: '800' as const },
  accuracyLabel: { fontSize: 10, color: t.textSub, marginTop: 1 },
  chapterMeta: { fontSize: 12, color: t.textSub, marginTop: 10, lineHeight: 17 },
  coverageTrack: {
    height: 6,
    backgroundColor: t.elevated,
    borderRadius: 3,
    overflow: 'hidden' as const,
    marginTop: 6,
  },
  coverageFill: { height: '100%' as const, backgroundColor: '#f97316', borderRadius: 3 },
  sectionFill: { backgroundColor: t.purple },
  chipRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 6, marginTop: 10 },
  chip: {
    backgroundColor: t.warningSoft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: { fontSize: 11, fontWeight: '600' as const, color: t.warning },
  practiceBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    backgroundColor: t.primarySoft,
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 12,
  },
  practiceBtnText: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  showAllBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 4,
    paddingVertical: 8,
    marginBottom: 4,
  },
  showAllText: { fontSize: 13, fontWeight: '600' as const, color: t.primary },
  hintCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 16,
    alignItems: 'center' as const,
    marginBottom: 10,
  },
  hintTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text, marginTop: 8 },
  hintText: {
    fontSize: 13,
    color: t.textSub,
    lineHeight: 19,
    textAlign: 'center' as const,
    marginTop: 4,
  },
  hintActions: { flexDirection: 'row' as const, gap: 10, marginTop: 12 },
  smallPrimary: {
    backgroundColor: t.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 12,
  },
  smallPrimaryText: { fontSize: 13, fontWeight: '700' as const, color: '#fff' },
  smallSecondary: {
    backgroundColor: t.primarySoft,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: t.primaryBorder,
  },
  smallSecondaryText: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  moreNote: { fontSize: 12, color: t.textMuted, textAlign: 'center' as const, marginTop: 2 },
});
