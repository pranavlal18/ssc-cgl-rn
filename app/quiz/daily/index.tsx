import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../../store/useAppStore';
import { getQuestions, getTopic, getChapter } from '../../../lib/data';
import { buildSets, getDailyQuizQuestions } from '../../../lib/mechanics';
import { getTodayISO } from '../../../lib/utils';

export default function DailyQuizScreen() {
  const router = useRouter();
  const { dailyQuizDone, completeDailyQuiz, startQuiz, answerQuestion, finishQuiz, recordMistake } = useAppStore();
  const today = getTodayISO();
  const isDone = dailyQuizDone === today;

  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Build daily quiz questions from all topics
    const allQuestions: any[] = [];
    getTopic('all')?.chapters?.forEach(ch => {
      allQuestions.push(...ch.questions);
    });
    // Fallback: flatten from all topics
    if (allQuestions.length === 0) {
      // Get from first topic
      const topic = getTopic(Object.keys({})[0] || '');
    }
    // Use daily quiz generator
    const daily = getDailyQuizQuestions(today, allQuestions.length > 0 ? allQuestions : []);
    setQuestions(daily);
    setLoading(false);
  }, []);

  if (loading) return <View style={styles.center}><Text>Loading...</Text></View>;

  const handleStart = () => {
    if (isDone) {
      Alert.alert('Already Completed', 'You have already completed today\'s daily quiz. Come back tomorrow!');
      return;
    }
    // Start a special daily quiz session
    startQuiz('daily', 'daily', 0);
    router.push('/quiz/daily/play');
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconWrapper}>
          <Ionicons name={isDone ? 'checkmark-circle' : 'calendar'} size={48} color={isDone ? '#059669' : '#2563eb'} />
        </View>
        <Text style={styles.title}>Daily Quiz</Text>
        <Text style={styles.subtitle}>
          {isDone ? 'Completed today! Come back tomorrow.' : '20 Questions • 200 Coins • Streak Bonus'}
        </Text>
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>20</Text>
            <Text style={styles.statLabel}>Questions</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>200</Text>
            <Text style={styles.statLabel}>Coins</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>5 min</Text>
            <Text style={styles.statLabel}>Time Limit</Text>
          </View>
        </View>
        <TouchableOpacity
          style={[styles.startBtn, isDone && styles.startBtnDisabled]}
          onPress={handleStart}
          disabled={isDone}
        >
          <Text style={styles.startBtnText}>{isDone ? 'Completed ✓' : 'Start Daily Quiz'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 24, borderWidth: 1, borderColor: '#e5e7eb', marginTop: 40 },
  iconWrapper: { alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '700', color: '#111827', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginBottom: 24 },
  stats: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 24, paddingVertical: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#f3f4f6' },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '700', color: '#111827' },
  statLabel: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  startBtn: { backgroundColor: '#2563eb', paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  startBtnDisabled: { backgroundColor: '#059669' },
  startBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});