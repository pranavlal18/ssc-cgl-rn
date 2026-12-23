import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ExamModeSwitch } from '../../components/ExamModeSwitch';
import { useAppStore } from '../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { rankWeakChapters } from '../../lib/stats';
import { TRICKS } from '../../lib/strategy';

type IconName = keyof typeof Ionicons.glyphMap;

interface HubCard {
  key: string;
  title: string;
  subtitle: string;
  icon: IconName;
  color: string;
  route: string;
}

export default function ImproveScreen() {
  const router = useRouter();
  const chapterStats = useAppStore(s => s.chapterStats);
  const mistakes = useAppStore(s => s.mistakes);
  const examHistory = useAppStore(s => s.examHistory);
  const examProfile = useAppStore(s => s.examProfile);
  const cbatHistory = useAppStore(s => s.cbatHistory);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const weakChapters = useMemo(
    () => rankWeakChapters({ chapterStats, mistakes }, 50),
    [chapterStats, mistakes]
  );

  const weakSubtitle =
    weakChapters.length > 0
      ? `${weakChapters.length} weak chapter${weakChapters.length === 1 ? '' : 's'} found · Smart Drill ready`
      : 'No weak areas yet — practice a quiz or mock to unlock';

  const cards: HubCard[] = [
    {
      key: 'weak',
      title: 'Weak Areas',
      subtitle: weakSubtitle,
      icon: 'analytics',
      color: '#dc2626',
      route: '/improve/weak-areas',
    },
    {
      key: 'pattern',
      title: 'Exam Pattern',
      subtitle: 'SSC Tier-I/II · RRB CBT-1/CBT-2 · Station Master CBAT',
      icon: 'reader',
      color: '#2563eb',
      route: '/improve/pattern',
    },
    ...(examProfile.activeExam !== 'ssc_cgl'
      ? [
          {
            key: 'cbat',
            title: 'Station Master CBAT',
            subtitle:
              cbatHistory.length > 0
                ? `${cbatHistory.length} battery runs logged · official T-score ≥ 42 per battery`
                : '5 timed practice batteries · official T-score ≥ 42 · 30% merit weight',
            icon: 'train' as IconName,
            color: '#0284c7',
            route: '/study/cbat',
          },
        ]
      : []),
    {
      key: 'tricks',
      title: 'Shortcuts & Tricks',
      subtitle: `${TRICKS.length} shortcuts across Quant, Reasoning, English, GK & strategy`,
      icon: 'flash',
      color: '#d97706',
      route: '/improve/tricks',
    },
    {
      key: 'history',
      title: 'Mock & CBAT History',
      subtitle:
        examHistory.length > 0 || cbatHistory.length > 0
          ? `${examHistory.length} exams · ${cbatHistory.length} CBAT runs · score trend`
          : 'View score trends once you complete a mock or CBAT drill',
      icon: 'stats-chart',
      color: '#7c3aed',
      route: '/improve/history',
    },
    {
      key: 'speedmath',
      title: 'Speed Math Drills',
      subtitle: 'Squares, cubes, %↔fraction & tables mental sprint',
      icon: 'speedometer',
      color: '#059669',
      route: '/study/speed-math',
    },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ExamModeSwitch />
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <Ionicons name="trending-up" size={26} color="#fff" />
        </View>
        <View style={styles.heroText}>
          <Text style={styles.heroTitle}>Your improvement plan</Text>
          <Text style={styles.heroSub}>
            Built from your own practice on this device. Works fully offline.
          </Text>
        </View>
      </View>

      <View style={styles.cards}>
        {cards.map(card => (
          <TouchableOpacity
            key={card.key}
            style={styles.card}
            onPress={() => router.push(card.route as any)}
            activeOpacity={0.8}
          >
            <View style={[styles.cardIcon, { backgroundColor: `${card.color}18` }]}>
              <Ionicons name={card.icon} size={24} color={card.color} />
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>{card.title}</Text>
              <Text style={styles.cardSub}>{card.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.infoCard}>
        <View style={styles.infoHeader}>
          <Ionicons name="shield-checkmark-outline" size={18} color={theme.primaryText} />
          <Text style={styles.infoTitle}>Private by design</Text>
        </View>
        <Text style={styles.infoText}>
          Weak areas and section scores are computed only from quizzes, aptitude sets and mock
          tests stored on your phone. Nothing is uploaded, and we never invent a weakness when
          there is no practice history.
        </Text>
      </View>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  hero: { flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: '#0f766e', borderRadius: 16, padding: 16, marginBottom: 16 },
  heroIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  heroText: { flex: 1 },
  heroTitle: { fontSize: 18, fontWeight: '700' as const, color: '#fff' },
  heroSub: { fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 3, lineHeight: 18 },
  cards: { gap: 10, marginBottom: 16 },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: t.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: t.border },
  cardIcon: { width: 46, height: 46, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  cardBody: { flex: 1, marginRight: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 3, lineHeight: 17 },
  infoCard: { backgroundColor: t.primarySoft, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: t.primaryBorder },
  infoHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, marginBottom: 6 },
  infoTitle: { fontSize: 13, fontWeight: '700' as const, color: t.primaryText },
  infoText: { fontSize: 12, color: t.primaryText, lineHeight: 18 },
});
