import React, { useCallback, useMemo } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { ExamModeSwitch } from '../../components/ExamModeSwitch';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { flattenCA, getCAData } from '../../lib/caSync';
import { formatDateISO, getTodayISO } from '../../lib/utils';
import { getStudyCatalog, getStudyCoverage } from '../../lib/study';
import { DATA } from '../../lib/data';
import { StatsCards } from '../../components/home/StatsCards';
import { DailyQuizCard } from '../../components/home/DailyQuizCard';
import { StudyTrackerCard } from '../../components/home/StudyTrackerCard';
import { ImproveCard } from '../../components/home/ImproveCard';
import { homeTokens } from '../../components/home/homeTokens';

type IconName = keyof typeof Ionicons.glyphMap;

interface QuickAction {
  name: string;
  icon: IconName;
  route: string;
  color: string;
}

const PRIMARY_QUICK_ACTIONS: QuickAction[] = [
  { name: 'Topic-wise Quiz', icon: 'grid', route: '/(tabs)/topics', color: '#2563eb' },
  { name: 'Master Notes', icon: 'book', route: '/study/master-notes', color: '#7c3aed' },
  { name: 'Saved Items', icon: 'bookmark', route: '/study/saved', color: '#0ea5e9' },
];

const SECONDARY_QUICK_ACTIONS: QuickAction[] = [
  { name: 'Current Affairs', icon: 'newspaper', route: '/study/current-affairs', color: '#0ea5e9' },
  { name: 'PY Papers', icon: 'trophy', route: '/study/pyq', color: '#f59e0b' },
  { name: 'Aptitude', icon: 'calculator', route: '/study/aptitude', color: '#ec4899' },
  { name: 'One-Liners', icon: 'document-text', route: '/study/oneliners', color: '#059669' },
  { name: 'Flashcards', icon: 'layers', route: '/study/flashcards', color: '#dc2626' },
  { name: 'My Mistakes', icon: 'alert-circle', route: '/study/mistakes', color: '#ea580c' },
];

const SM_CBAT_ACTION: QuickAction = {
  name: 'SM CBAT',
  icon: 'train',
  route: '/study/cbat',
  color: '#0284c7',
};

export default function HomeScreen() {
  const streak = useAppStore(s => s.streak);
  const points = useAppStore(s => s.points);
  const dailyQuizDone = useAppStore(s => s.dailyQuizDone);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const studyRecords = useAppStore(s => s.studyRecords);
  const resetStreakIfNeeded = useAppStore(s => s.resetStreakIfNeeded);
  const router = useRouter();
  const theme = useTheme();
  const tokens = homeTokens(theme);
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
        ? [...PRIMARY_QUICK_ACTIONS, ...SECONDARY_QUICK_ACTIONS]
        : [
            ...PRIMARY_QUICK_ACTIONS,
            ...SECONDARY_QUICK_ACTIONS.slice(0, 5),
            SM_CBAT_ACTION,
            SECONDARY_QUICK_ACTIONS[5],
          ],
    [activeExam]
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <ExamModeSwitch />
      <StatsCards streak={streak} points={points} />

      <TouchableOpacity
        style={styles.searchBar}
        onPress={() => router.push('/study/search')}
        activeOpacity={0.85}
      >
        <Ionicons name="search" size={18} color={tokens.textMuted} />
        <Text style={styles.searchPlaceholder} numberOfLines={1}>
          Search topics, one-liners, PYQs, or questions…
        </Text>
      </TouchableOpacity>

      <View style={styles.headingRow}>
        <View style={styles.headingAccent} />
        <Text style={styles.heading}>Practice & Plan</Text>
      </View>

      <DailyQuizCard done={isDailyDone} onPress={() => router.push('/quiz/daily')} />
      <StudyTrackerCard
        studied={studyProgress.studied}
        total={studyProgress.total}
        onPress={() => router.push('/study/tracker' as never)}
      />
      <ImproveCard onPress={() => router.push('/improve' as never)} />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          {quickActions.map(action => (
            <TouchableOpacity
              key={action.name}
              style={styles.actionCard}
              onPress={() => router.push(action.route as never)}
              activeOpacity={0.8}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: `${action.color}18` }]}>
                <Ionicons name={action.icon} size={22} color={action.color} />
              </View>
              <Text style={styles.actionLabel} numberOfLines={2}>
                {action.name}
              </Text>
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
                <Text style={styles.caTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.caBody} numberOfLines={2}>
                  {item.body}
                </Text>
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

const createStyles = (t: AppTheme) => {
  const v = homeTokens(t);
  return {
    container: { flex: 1, backgroundColor: v.screenBg },
    content: { padding: 16, paddingBottom: 40 },
    searchBar: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: v.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: v.border,
      marginBottom: 18,
    },
    searchPlaceholder: { flex: 1, fontSize: 14, color: v.textMuted },
    headingRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, marginBottom: 12 },
    headingAccent: { width: 4, height: 18, borderRadius: 2, backgroundColor: v.blueGradient[0] },
    heading: { fontSize: 18, fontWeight: '800' as const, color: v.text },
    section: { marginBottom: 22 },
    sectionHeader: {
      flexDirection: 'row' as const,
      justifyContent: 'space-between' as const,
      alignItems: 'center' as const,
      marginBottom: 12,
    },
    sectionTitle: { fontSize: 17, fontWeight: '700' as const, color: v.text, marginBottom: 10 },
    viewAll: { fontSize: 14, fontWeight: '600' as const, color: t.primary, marginBottom: 10 },
    actionGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 10 },
    actionCard: {
      width: '31%' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      paddingVertical: 14,
      paddingHorizontal: 6,
      backgroundColor: v.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: v.border,
    },
    actionIconWrap: {
      width: 40,
      height: 40,
      borderRadius: 11,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      marginBottom: 7,
    },
    actionLabel: { fontSize: 12, fontWeight: '600' as const, color: v.text, textAlign: 'center' as const },
    caList: { gap: 10 },
    caCard: {
      backgroundColor: v.surface,
      padding: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: v.border,
    },
    caDate: { fontSize: 11, fontWeight: '700' as const, color: t.primary, marginBottom: 4 },
    caTitle: { fontSize: 14, fontWeight: '600' as const, color: v.text, marginBottom: 4, lineHeight: 20 },
    caBody: { fontSize: 13, color: v.textSub, marginBottom: 4, lineHeight: 19 },
    caMeta: { fontSize: 11, color: v.textMuted, textTransform: 'capitalize' as const },
  };
};
