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
import { getDueItems, getStudyCatalog } from '../../lib/study';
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

export default function HomeScreen() {
  const streak = useAppStore(s => s.streak);
  const coins = useAppStore(s => s.coins);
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

  const studyTrackerSub = useMemo(() => {
    if (DATA.bank.topics.length === 0) {
      return 'Mark what you studied across GK, Maths, Reasoning & English';
    }
    const catalog = getStudyCatalog(
      { bankTopics: DATA.bank.topics, aptSubjects: DATA.aptitude.subjects },
      activeExam
    );
    const dueCount = getDueItems(catalog, studyRecords, today).length;
    if (dueCount > 0) {
      return `${dueCount} revision${dueCount === 1 ? '' : 's'} due · mark what you studied or get a suggestion`;
    }
    if (Object.keys(studyRecords).length === 0) {
      return 'Mark what you studied across GK, Maths, Reasoning & English';
    }
    return "Mark what you studied or get today's suggestion";
  }, [activeExam, studyRecords, today]);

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
          <Text style={styles.statLabel}>Coins</Text>
          <Text style={styles.statValue}>🪙 {formatNumber(coins)}</Text>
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

      <TouchableOpacity
        style={styles.studyTrackerCard}
        onPress={() => router.push('/study/tracker' as any)}
        activeOpacity={0.85}
      >
        <View style={styles.studyTrackerIcon}>
          <Ionicons name="checkbox-outline" size={26} color={theme.indigo} />
        </View>
        <View style={styles.dailyText}>
          <Text style={styles.studyTrackerTitle}>Study Tracker</Text>
          <Text style={styles.studyTrackerSub}>{studyTrackerSub}</Text>
        </View>
        <Ionicons name="chevron-forward" size={24} color={theme.indigo} />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.improveCard}
        onPress={() => router.push('/improve' as any)}
        activeOpacity={0.85}
      >
        <View style={styles.improveIcon}>
          <Ionicons name="trending-up" size={26} color={theme.teal} />
        </View>
        <View style={styles.dailyText}>
          <Text style={styles.improveTitle}>Improve</Text>
          <Text style={styles.improveSub}>
            Weak areas · Exam pattern · Shortcuts · Today’s focus
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={24} color={theme.teal} />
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
  dailyCard: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 16, backgroundColor: t.primary, borderRadius: 14, marginBottom: 24 },
  dailyCardDone: { backgroundColor: t.success },
  dailyIcon: { marginRight: 12 },
  dailyText: { flex: 1 },
  dailyTitle: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
  dailySub: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  improveCard: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.tealSoft, borderRadius: 14, borderWidth: 1, borderColor: t.tealBorder, marginTop: -12, marginBottom: 24 },
  improveIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12, backgroundColor: t.card },
  improveTitle: { fontSize: 16, fontWeight: '700' as const, color: t.teal },
  improveSub: { fontSize: 12, color: t.teal, marginTop: 2 },
  studyTrackerCard: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.indigoSoft, borderRadius: 14, borderWidth: 1, borderColor: t.indigo, marginBottom: 12 },
  studyTrackerIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12, backgroundColor: t.card },
  studyTrackerTitle: { fontSize: 16, fontWeight: '700' as const, color: t.indigo },
  studyTrackerSub: { fontSize: 12, color: t.indigo, marginTop: 2 },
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
