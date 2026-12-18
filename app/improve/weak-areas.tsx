import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { rankWeakChapters, rankWeakSections, WeakChapter } from '../../lib/stats';
import {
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

/** All questions (with bank qids when available) from one weak chapter. */
function collectChapterEntries(wc: WeakChapter): { question: Question; qid: string | null }[] {
  if (wc.kind === 'bank') {
    const chapter = getChapter(wc.topicId, wc.chapterId);
    if (!chapter) return [];
    return chapter.questions.map((question, i) => ({
      question,
      qid: makeQid(wc.topicId, wc.chapterId, i),
    }));
  }
  const chapter = getAptitudeChapter(wc.topicId, wc.chapterId);
  if (!chapter) return [];
  const out: { question: Question; qid: string | null }[] = [];
  for (const type of chapter.types) {
    for (const set of type.sets) {
      for (const q of set.questions) out.push({ question: q, qid: null });
    }
    for (const level of type.levels) {
      for (const set of level.sets) {
        for (const q of set.questions) out.push({ question: q, qid: null });
      }
    }
  }
  return out;
}

export default function WeakAreasScreen() {
  const router = useRouter();
  const chapterStats = useAppStore(s => s.chapterStats);
  const mistakes = useAppStore(s => s.mistakes);
  const examHistory = useAppStore(s => s.examHistory);
  const startCustomQuiz = useAppStore(s => s.startCustomQuiz);
  const [showAllChapters, setShowAllChapters] = useState(false);

  const allChapters = useMemo(
    () => rankWeakChapters({ chapterStats, mistakes }, 30),
    [chapterStats, mistakes]
  );
  const sections = useMemo(() => rankWeakSections(examHistory, 10), [examHistory]);

  const visibleChapters = showAllChapters ? allChapters : allChapters.slice(0, 5);
  const visibleSections = sections.slice(0, 5);
  const top3 = allChapters.slice(0, 3);
  const hasData = allChapters.length > 0 || sections.length > 0;

  const startSmartDrill = () => {
    if (top3.length === 0) return;
    const seen = new Set<string>();
    const pool: { question: Question; qid: string | null }[] = [];
    for (const wc of top3) {
      for (const item of collectChapterEntries(wc)) {
        const key = item.question.q;
        if (seen.has(key)) continue;
        seen.add(key);
        pool.push(item);
      }
    }
    if (pool.length === 0) {
      Alert.alert('Nothing to drill yet', 'Open a chapter and practise a few questions first.');
      return;
    }
    const count = Math.min(10, pool.length);
    const step = Math.max(1, Math.floor(pool.length / count));
    const picked: { question: Question; qid: string | null }[] = [];
    for (let i = 0; i < count; i++) {
      const item = pool[(i * step) % pool.length];
      if (item && !picked.includes(item)) picked.push(item);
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
        <Ionicons name="information-circle-outline" size={18} color="#1e40af" />
        <Text style={styles.noteText}>
          Ranked from your own answers using accuracy, saved mistakes, recency and chapter coverage.
          Removed mistakes stop counting immediately.
        </Text>
      </View>

      {!hasData ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="bar-chart-outline" size={34} color="#2563eb" />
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
              onPress={() => router.push('/mock/mock-1')}
              activeOpacity={0.85}
            >
              <Ionicons name="timer-outline" size={18} color="#2563eb" />
              <Text style={styles.secondaryBtnText}>Try a Quick Mock</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => router.push('/mock/mock-full-1')} activeOpacity={0.8}>
            <Text style={styles.linkText}>or start the 100-question Full Mock →</Text>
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
              <Ionicons name="book-outline" size={22} color="#2563eb" />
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
                  <Ionicons name="arrow-forward" size={15} color="#2563eb" />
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
                color="#2563eb"
              />
            </TouchableOpacity>
          )}

          <View style={[styles.sectionHeader, styles.sectionHeaderSpaced]}>
            <Text style={styles.sectionTitle}>Weakest Sections</Text>
            {sections.length > 0 && <Text style={styles.sectionCount}>From mocks & PYQ</Text>}
          </View>

          {sections.length === 0 ? (
            <View style={styles.hintCard}>
              <Ionicons name="reader-outline" size={22} color="#2563eb" />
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40 },
  noteBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    padding: 12,
    marginBottom: 14,
  },
  noteText: { flex: 1, fontSize: 12, color: '#1e40af', lineHeight: 18 },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 20,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#111827', textAlign: 'center' },
  emptyText: {
    fontSize: 13,
    color: '#4b5563',
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  emptyActions: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 12,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700', color: '#2563eb' },
  linkText: { fontSize: 13, fontWeight: '600', color: '#2563eb', marginTop: 14 },
  measureBox: {
    alignSelf: 'stretch',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    marginTop: 18,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  measureTitle: { fontSize: 13, fontWeight: '700', color: '#111827', marginBottom: 6 },
  measureText: { fontSize: 12, color: '#4b5563', lineHeight: 19 },
  drillCard: { backgroundColor: '#0f766e', borderRadius: 16, padding: 16, marginBottom: 16 },
  drillHeader: { flexDirection: 'row', alignItems: 'center' },
  drillIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  drillHeaderText: { flex: 1 },
  drillTitle: { fontSize: 17, fontWeight: '700', color: '#fff' },
  drillSub: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  drillList: { fontSize: 13, color: '#ccfbf1', marginTop: 10, lineHeight: 19 },
  drillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingVertical: 11,
    marginTop: 12,
  },
  drillBtnText: { fontSize: 15, fontWeight: '700', color: '#0f766e' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionHeaderSpaced: { marginTop: 20 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  sectionCount: { fontSize: 12, color: '#6b7280', fontWeight: '600' },
  chapterCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 14,
    marginBottom: 10,
  },
  sectionCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 14,
    marginBottom: 10,
  },
  chapterTop: { flexDirection: 'row', alignItems: 'center' },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rankText: { fontSize: 13, fontWeight: '800', color: '#b91c1c' },
  sectionIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  chapterTitleWrap: { flex: 1, marginRight: 8 },
  chapterName: { fontSize: 15, fontWeight: '700', color: '#111827', lineHeight: 20 },
  chapterTopic: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  accuracyBox: { alignItems: 'flex-end', minWidth: 62 },
  accuracyValue: { fontSize: 18, fontWeight: '800' },
  accuracyLabel: { fontSize: 10, color: '#6b7280', marginTop: 1 },
  chapterMeta: { fontSize: 12, color: '#6b7280', marginTop: 10, lineHeight: 17 },
  coverageTrack: {
    height: 6,
    backgroundColor: '#f3f4f6',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 6,
  },
  coverageFill: { height: '100%', backgroundColor: '#f97316', borderRadius: 3 },
  sectionFill: { backgroundColor: '#7c3aed' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: {
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: { fontSize: 11, fontWeight: '600', color: '#92400e' },
  practiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 12,
  },
  practiceBtnText: { fontSize: 13, fontWeight: '700', color: '#2563eb' },
  showAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    marginBottom: 4,
  },
  showAllText: { fontSize: 13, fontWeight: '600', color: '#2563eb' },
  hintCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 16,
    alignItems: 'center',
    marginBottom: 10,
  },
  hintTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginTop: 8 },
  hintText: {
    fontSize: 13,
    color: '#6b7280',
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 4,
  },
  hintActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  smallPrimary: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 12,
  },
  smallPrimaryText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  smallSecondary: {
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  smallSecondaryText: { fontSize: 13, fontWeight: '700', color: '#2563eb' },
  moreNote: { fontSize: 12, color: '#9ca3af', textAlign: 'center', marginTop: 2 },
});
