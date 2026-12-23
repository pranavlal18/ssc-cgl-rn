import React, { useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { ExamModeSwitch } from '../../components/ExamModeSwitch';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { flattenCA, getCAData } from '../../lib/caSync';
import { formatDateISO, formatNumber, getTodayISO } from '../../lib/utils';
import { getStudyCatalog, getStudyCoverage } from '../../lib/study';
import { DATA } from '../../lib/data';

type IconName = keyof typeof Ionicons.glyphMap;

interface QuickAction {
  name: string;
  icon: IconName;
  route: string;
  color: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  { name: 'Topic-wise GK', icon: 'grid', route: '/(tabs)/topics', color: '#2563eb' },
  { name: 'Master Notes', icon: 'book', route: '/study/master-notes', color: '#7c3aed' },
  { name: 'Current Affairs', icon: 'newspaper', route: '/study/current-affairs', color: '#0ea5e9' },
  { name: 'PY Papers', icon: 'trophy', route: '/study/pyq', color: '#f59e0b' },
  { name: 'Aptitude', icon: 'calculator', route: '/study/aptitude', color: '#ec4899' },
  { name: 'One-Liners', icon: 'document-text', route: '/study/oneliners', color: '#059669' },
  { name: 'Flashcards', icon: 'layers', route: '/study/flashcards', color: '#dc2626' },
  { name: 'My Mistakes', icon: 'alert-circle', route: '/study/mistakes', color: '#ea580c' },
];

function pct(n: number, total: number): `${number}%` {
  const v = total > 0 ? Math.max(0, Math.min(100, Math.round((n / total) * 100))) : 0;
  return `${v}%`;
}

export default function HomeScreen() {
  const streak = useAppStore(s => s.streak);
  const points = useAppStore(s => s.points);
  const dailyQuizDone = useAppStore(s => s.dailyQuizDone);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const studyRecords = useAppStore(s => s.studyRecords);
  const resetStreakIfNeeded = useAppStore(s => s.resetStreakIfNeeded);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const today = getTodayISO();
  const isDailyDone = dailyQuizDone === today;

  // Keep the displayed streak honest across midnight / long sessions.
  useFocusEffect(
    useCallback(() => {
      resetStreakIfNeeded();
    }, [resetStreakIfNeeded])
  );

  const latestCA = useMemo(() => flattenCA(getCAData()).slice(0, 3), []);

  const studyProgress = useMemo(() => {
    if (DATA.bank.topics.length === 0) return { studied: 0, total: 0 };
    const catalog = getStudyCatalog(
      { bankTopics: DATA.bank.topics, aptSubjects: DATA.aptitude.subjects },
      activeExam
    );
    const coverage = getStudyCoverage(catalog, studyRecords);
    return { studied: coverage.overall.studied, total: coverage.overall.total };
  }, [activeExam, studyRecords]);

  const quickActions = useMemo(
    () =>
      activeExam === 'ssc_cgl'
        ? QUICK_ACTIONS
        : [
            ...QUICK_ACTIONS.slice(0, 7),
            { name: 'SM CBAT Psycho', icon: 'train' as IconName, route: '/study/cbat', color: '#0284c7' },
            QUICK_ACTIONS[7],
          ],
    [activeExam]
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ExamModeSwitch />
      <View style={styles.statRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Current Streak</Text>
          <Text style={styles.statValue}>🔥 {streak} Day{streak !== 1 ? 's' : ''}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Points</Text>
          <Text style={styles.statValue}>★ {formatNumber(points)}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.searchBar}
        onPress={() => router.push('/study/search')}
        activeOpacity={0.85}
      >
        <Ionicons name="search" size={18} color={theme.textMuted} />
        <Text style={styles.searchPlaceholder}>Search topics, one-liners, PYQs, or questions…</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.dailyCard, isDailyDone && styles.dailyCardDone]}
        onPress={() => router.push('/quiz/daily')}
        activeOpacity={0.85}
      >
        <View style={styles.dailyIcon}>
          <Ionicons name={isDailyDone ? 'checkmark-circle' : 'calendar'} size={28} color="#fff" />
        </View>
        <View style={styles.dailyText}>
          <Text style={styles.dailyTitle}>Daily Quiz</Text>
          <Text style={styles.dailySub}>
            {isDailyDone ? 'Completed today ✓' : '20 Questions · 15 min · Extend your streak'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Study Tracker — lavender, calm, progress-first */}
      <TouchableOpacity
        style={styles.studyTrackerCard}
        onPress={() => router.push('/study/tracker' as any)}
        activeOpacity={0.85}
      >
        <View pointerEvents="none" style={styles.stClip}>
          <View style={styles.stBlob} />
        </View>
        <View style={styles.stIllustration}>
          <View style={styles.stIllustrationCircle}>
            <Ionicons name="clipboard-outline" size={30} color="#7c3aed" />
          </View>
          <View style={styles.stIllustrationBadge}>
            <Ionicons name="checkmark" size={11} color="#fff" />
          </View>
        </View>
        <View style={styles.stBody}>
          <Text style={styles.stTitle}>Study Tracker</Text>
          <Text style={styles.stSub}>Plan, study, revise & track progress</Text>
          <View style={styles.stProgressRow}>
            <View style={styles.stProgressTrack}>
              <View
                style={[
                  styles.stProgressFill,
                  { width: pct(studyProgress.studied, studyProgress.total) },
                ]}
              />
            </View>
          </View>
          <Text style={styles.stProgressText}>
            {studyProgress.total > 0
              ? `${studyProgress.studied} of ${studyProgress.total} chapters studied`
              : 'Chapters load with the study content'}
          </Text>
          <View style={styles.stCta}>
            <Text style={styles.stCtaText}>View Plan</Text>
            <Ionicons name="chevron-forward" size={13} color="#fff" />
          </View>
        </View>
      </TouchableOpacity>

      {/* Improve — deep teal, energetic, analytics-first */}
      <TouchableOpacity
        style={styles.improveCard}
        onPress={() => router.push('/improve' as any)}
        activeOpacity={0.85}
      >
        <View pointerEvents="none" style={styles.improveClip}>
          <View style={styles.improveGlow} />
          <View style={styles.improveGlowTop} />
        </View>
        <View style={styles.improveGraphic}>
          <Ionicons name="trending-up" size={22} color="#fbbf24" style={styles.improveArrow} />
          <View style={styles.improveBars}>
            <View style={[styles.improveBar, { height: 14, backgroundColor: '#2dd4bf' }]} />
            <View style={[styles.improveBar, { height: 24, backgroundColor: '#34d399' }]} />
            <View style={[styles.improveBar, { height: 36, backgroundColor: '#6ee7b7' }]} />
            <View style={[styles.improveBar, { height: 46, backgroundColor: '#a7f3d0' }]} />
          </View>
        </View>
        <View style={styles.improveBody}>
          <Text style={styles.improveTitle}>Improve</Text>
          <Text style={styles.improveSub}>Weak areas · Exam pattern · Shortcuts</Text>
          <View style={styles.improveCta}>
            <Text style={styles.improveCtaText}>Focus Now</Text>
            <Ionicons name="chevron-forward" size={13} color="#065f46" />
          </View>
        </View>
      </TouchableOpacity>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          {quickActions.map(action => (
            <TouchableOpacity
              key={action.name}
              style={styles.actionCard}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.8}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: `${action.color}18` }]}>
                <Ionicons name={action.icon} size={24} color={action.color} />
              </View>
              <Text style={styles.actionLabel}>{action.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {latestCA.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Latest Updates</Text>
            <TouchableOpacity onPress={() => router.push('/study/current-affairs')}>
              <Text style={styles.viewAll}>View all</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.caList}>
            {latestCA.map((item, i) => (
              <TouchableOpacity
                key={`${item.date}-${i}`}
                style={styles.caCard}
                onPress={() => router.push('/study/current-affairs')}
                activeOpacity={0.85}
              >
                <Text style={styles.caDate}>{formatDateISO(item.date)}</Text>
                <Text style={styles.caTitle} numberOfLines={2}>{item.title}</Text>
                <Text style={styles.caBody} numberOfLines={2}>{item.body}</Text>
                {item.tags.length > 0 && (
                  <Text style={styles.caMeta}>{item.tags.slice(0, 3).join(' · ')}</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  statRow: { flexDirection: 'row' as const, gap: 12, marginBottom: 16 },
  statCard: { flex: 1, padding: 16, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  statLabel: { fontSize: 12, color: t.textSub, marginBottom: 4 },
  statValue: { fontSize: 20, fontWeight: '700' as const, color: t.text },
  searchBar: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, marginBottom: 16 },
  searchPlaceholder: { flex: 1, fontSize: 14, color: t.textMuted },
  dailyCard: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 16, backgroundColor: t.primary, borderRadius: 18, marginBottom: 16 },
  dailyCardDone: { backgroundColor: t.success },
  dailyIcon: { marginRight: 12 },
  dailyText: { flex: 1 },
  dailyTitle: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
  dailySub: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  // Study Tracker: lavender, horizontal, progress-first.
  studyTrackerCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: 16,
    backgroundColor: '#f3efff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#c4b5fd',
    marginBottom: 16,
    shadowColor: '#7c3aed',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  stClip: { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0, borderRadius: 18, overflow: 'hidden' as const },
  stBlob: { position: 'absolute' as const, top: -36, right: -36, width: 130, height: 130, borderRadius: 65, backgroundColor: '#e9e0ff' },
  stIllustration: { width: 64, height: 64, marginRight: 14, alignItems: 'center' as const, justifyContent: 'center' as const },
  stIllustrationCircle: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#e9e0ff', alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 1, borderColor: '#d8ccff' },
  stIllustrationBadge: { position: 'absolute' as const, right: 0, bottom: 0, width: 20, height: 20, borderRadius: 10, backgroundColor: '#7c3aed', alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 2, borderColor: '#f3efff' },
  stBody: { flex: 1, minWidth: 0 },
  stTitle: { fontSize: 16, fontWeight: '800' as const, color: '#4c1d95' },
  stSub: { fontSize: 12, color: '#6d5b9e', marginTop: 2, lineHeight: 16 },
  stProgressRow: { marginTop: 10 },
  stProgressTrack: { height: 6, borderRadius: 3, backgroundColor: '#e4dbfa', overflow: 'hidden' as const },
  stProgressFill: { height: '100%' as const, borderRadius: 3, backgroundColor: '#7c3aed' },
  stProgressText: { fontSize: 11, fontWeight: '600' as const, color: '#6d5b9e', marginTop: 5 },
  stCta: { flexDirection: 'row' as const, alignItems: 'center' as const, alignSelf: 'flex-start' as const, gap: 3, backgroundColor: '#7c3aed', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, marginTop: 10 },
  stCtaText: { fontSize: 12, fontWeight: '700' as const, color: '#fff' },
  // Improve: deep teal, graphic left, text + CTA right.
  improveCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: 16,
    backgroundColor: '#0b3b36',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#115e59',
    marginBottom: 24,
    shadowColor: '#0f766e',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  improveClip: { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0, borderRadius: 18, overflow: 'hidden' as const },
  improveGlow: { position: 'absolute' as const, right: -50, bottom: -60, width: 200, height: 160, borderRadius: 100, backgroundColor: 'rgba(16,185,129,0.18)' },
  improveGlowTop: { position: 'absolute' as const, left: -40, top: -50, width: 140, height: 120, borderRadius: 70, backgroundColor: 'rgba(45,212,191,0.10)' },
  improveGraphic: { width: 76, height: 64, marginRight: 14, justifyContent: 'flex-end' as const },
  improveArrow: { position: 'absolute' as const, top: 0, right: 4 },
  improveBars: { flexDirection: 'row' as const, alignItems: 'flex-end' as const, gap: 4 },
  improveBar: { width: 10, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  improveBody: { flex: 1, minWidth: 0 },
  improveTitle: { fontSize: 17, fontWeight: '800' as const, color: '#ffffff' },
  improveSub: { fontSize: 12, color: '#a7f3d0', marginTop: 2, lineHeight: 16 },
  improveCta: { flexDirection: 'row' as const, alignItems: 'center' as const, alignSelf: 'flex-start' as const, gap: 3, backgroundColor: '#d1fae5', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, marginTop: 10 },
  improveCtaText: { fontSize: 12, fontWeight: '800' as const, color: '#065f46' },
  section: { marginBottom: 24 },
  sectionHeader: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700' as const, color: t.text, marginBottom: 12 },
  viewAll: { fontSize: 14, fontWeight: '600' as const, color: t.primary, marginBottom: 12 },
  actionGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 12 },
  actionCard: { width: '47%' as const, flexGrow: 1, flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border },
  actionIconWrap: { width: 40, height: 40, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 10 },
  actionLabel: { flex: 1, fontSize: 14, fontWeight: '600' as const, color: t.text },
  caList: { gap: 10 },
  caCard: { backgroundColor: t.card, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  caDate: { fontSize: 11, fontWeight: '700' as const, color: t.primary, marginBottom: 4 },
  caTitle: { fontSize: 14, fontWeight: '600' as const, color: t.text, marginBottom: 4, lineHeight: 20 },
  caBody: { fontSize: 13, color: t.textSub, marginBottom: 4, lineHeight: 19 },
  caMeta: { fontSize: 11, color: t.textMuted, textTransform: 'capitalize' as const },
});
