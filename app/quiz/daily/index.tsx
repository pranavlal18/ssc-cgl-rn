import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { getTodayISO } from '../../../lib/utils';

export default function DailyQuizScreen() {
  const router = useRouter();
  const dailyQuizDone = useAppStore(s => s.dailyQuizDone);
  const streak = useAppStore(s => s.streak);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const today = getTodayISO();
  const isDone = dailyQuizDone === today;

  const handleStart = () => {
    if (isDone) return;
    const ok = useAppStore.getState().startDailyQuiz(today);
    if (!ok) {
      Alert.alert('Could not start', 'No questions are available for the daily quiz.');
      return;
    }
    router.push('/quiz/daily/play');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.iconWrapper}>
          <Ionicons
            name={isDone ? 'checkmark-circle' : 'calendar'}
            size={52}
            color={isDone ? theme.success : theme.primary}
          />
        </View>
        <Text style={styles.title}>Daily Quiz</Text>
        <Text style={styles.subtitle}>
          {isDone
            ? 'Completed today! Come back tomorrow to keep your streak going.'
            : '20 questions picked for today from the full question bank.'}
        </Text>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>20</Text>
            <Text style={styles.statLabel}>Questions</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>15 min</Text>
            <Text style={styles.statLabel}>Time Limit</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>🔥 {streak}</Text>
            <Text style={styles.statLabel}>Current Streak</Text>
          </View>
        </View>

        <View style={styles.rules}>
          <Text style={styles.rulesTitle}>How it works</Text>
          <Text style={styles.rule}>• +10 points per correct answer, −3 per wrong answer</Text>
          <Text style={styles.rule}>• Streak bonuses at 3, 5 and 10 correct answers in a row</Text>
          <Text style={styles.rule}>• +20 points on completing the quiz, plus +30 for 80%+ accuracy or +50 for 100%</Text>
          <Text style={styles.rule}>• Any quiz, mock or study mark keeps your daily streak alive</Text>
        </View>

        <TouchableOpacity
          style={[styles.startBtn, isDone && styles.startBtnDisabled]}
          onPress={handleStart}
          disabled={isDone}
          activeOpacity={0.85}
        >
          <Text style={styles.startBtnText}>{isDone ? 'Completed Today ✓' : 'Start Daily Quiz'}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: t.card, borderRadius: 16, padding: 22, borderWidth: 1, borderColor: t.border },
  iconWrapper: { alignItems: 'center' as const, marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '700' as const, color: t.text, textAlign: 'center' as const, marginBottom: 8 },
  subtitle: { fontSize: 14, color: t.textSub, textAlign: 'center' as const, marginBottom: 20, lineHeight: 20 },
  stats: { flexDirection: 'row' as const, justifyContent: 'space-around' as const, marginBottom: 20, paddingVertical: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.borderSubtle },
  stat: { alignItems: 'center' as const },
  statValue: { fontSize: 20, fontWeight: '700' as const, color: t.text },
  statLabel: { fontSize: 12, color: t.textSub, marginTop: 2 },
  rules: { backgroundColor: t.primarySoft, borderRadius: 12, padding: 14, marginBottom: 22 },
  rulesTitle: { fontSize: 13, fontWeight: '700' as const, color: t.primaryText, marginBottom: 8 },
  rule: { fontSize: 13, color: t.primaryText, lineHeight: 20 },
  startBtn: { backgroundColor: t.primary, paddingVertical: 16, borderRadius: 12, alignItems: 'center' as const },
  startBtnDisabled: { backgroundColor: t.success },
  startBtnText: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
});
