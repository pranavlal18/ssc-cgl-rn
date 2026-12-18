import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { DATA, getTopicQuestionCount } from '../lib/data';
import { formatNumber } from '../lib/utils';

type IconName = keyof typeof Ionicons.glyphMap;

const RULES: { icon: IconName; color: string; title: string; body: string }[] = [
  { icon: 'checkmark-circle', color: '#059669', title: 'Correct answer', body: '+10 coins' },
  { icon: 'close-circle', color: '#dc2626', title: 'Wrong answer', body: '−3 coins' },
  { icon: 'flame', color: '#f59e0b', title: 'Correct streaks', body: '+5 at 3, +10 at 5, +25 at 10 and every 10 after' },
  { icon: 'flag', color: '#2563eb', title: 'Finish a set', body: '+20 coins' },
  { icon: 'ribbon', color: '#7c3aed', title: 'Accuracy bonus', body: '+30 for 80%+, +50 for 100%' },
];

const MODES: { icon: IconName; color: string; title: string; body: string }[] = [
  { icon: 'book', color: '#2563eb', title: 'Practice Sets', body: 'Chapter-wise sets with instant answers and explanations. Rewards are paid once per set.' },
  { icon: 'calendar', color: '#059669', title: 'Daily Quiz', body: '20 questions, 15 minutes, once a day. Completing it extends your daily streak.' },
  { icon: 'timer', color: '#f59e0b', title: 'Marathon', body: '60 questions in 5 minutes. Best streak and accuracy win big.' },
  { icon: 'trophy', color: '#dc2626', title: 'Mock Tests', body: 'Full Tier-I pattern papers with +2 / −0.5 marking. No coins.' },
  { icon: 'refresh', color: '#7c3aed', title: 'Retest & Bookmarks', body: 'Re-attempt your mistakes or bookmarked questions as a custom quiz.' },
];

export default function AboutScreen() {
  const router = useRouter();

  const totalQuestions = DATA.bank.topics.reduce((sum, t) => sum + getTopicQuestionCount(t), 0);
  const totalChapters = DATA.bank.topics.reduce((sum, t) => sum + t.chapters.length, 0);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'About' }} />
      <View style={styles.hero}>
        <View style={styles.logoCircle}>
          <Ionicons name="trending-up" size={44} color="#fff" />
        </View>
        <Text style={styles.appName}>SSC Mock</Text>
        <Text style={styles.version}>Version {Constants.expoConfig?.version ?? '1.1.0'}</Text>
        <Text style={styles.tagline}>
          Offline-first exam preparation for SSC CGL 2027 and other competitive exams.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>What’s inside</Text>
        <Text style={styles.bullet}>• {formatNumber(totalQuestions)} practice questions across {DATA.bank.topics.length} topics and {totalChapters} chapters</Text>
        <Text style={styles.bullet}>• {DATA.aptitude.subjects.length} aptitude subjects with topic-wise practice sets and levels</Text>
        <Text style={styles.bullet}>• Previous year papers for SSC and Railway exams with real exam marking</Text>
        <Text style={styles.bullet}>• Master Notes, One-Liners, Flashcards, Current Affairs, Bookmarks and Mistake tracking</Text>
        <Text style={styles.bullet}>• Everything works offline. No ads, no accounts, no tracking.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Coin Rules</Text>
        {RULES.map(r => (
          <View key={r.title} style={styles.ruleRow}>
            <Ionicons name={r.icon} size={20} color={r.color} />
            <View style={styles.ruleTextWrap}>
              <Text style={styles.ruleTitle}>{r.title}</Text>
              <Text style={styles.ruleBody}>{r.body}</Text>
            </View>
          </View>
        ))}
        <Text style={styles.footnote}>
          A skipped question does not break your streak or cost coins. Asked a question you have never answered — choose Skip / Next to come back before submitting.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Ways to Practice</Text>
        {MODES.map(m => (
          <View key={m.title} style={styles.ruleRow}>
            <Ionicons name={m.icon} size={20} color={m.color} />
            <View style={styles.ruleTextWrap}>
              <Text style={styles.ruleTitle}>{m.title}</Text>
              <Text style={styles.ruleBody}>{m.body}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Data & Privacy</Text>
        <Text style={styles.paragraph}>
          All questions, notes and progress are stored on your device. Current Affairs highlights are bundled with the app and
          can refresh from a weekly feed when one is configured; otherwise the bundled set is used.
        </Text>
        <Text style={styles.paragraph}>
          Your bookmarks, mistakes, completed sets, coins and streak never leave the phone.
        </Text>
      </View>

      <TouchableOpacity style={styles.linkBtn} onPress={() => router.push('/settings')}>
        <Ionicons name="settings-outline" size={18} color="#2563eb" />
        <Text style={styles.linkBtnText}>Open Settings</Text>
      </TouchableOpacity>

      <Text style={styles.copyright}>Made for SSC CGL 2027 preparation · Works fully offline</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 48 },
  hero: { alignItems: 'center', marginBottom: 20, marginTop: 8 },
  logoCircle: { width: 84, height: 84, borderRadius: 24, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  appName: { fontSize: 26, fontWeight: '800', color: '#111827' },
  version: { fontSize: 13, fontWeight: '600', color: '#2563eb', marginTop: 2 },
  tagline: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginTop: 8, lineHeight: 20, paddingHorizontal: 12 },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e5e7eb', padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 10 },
  bullet: { fontSize: 13, color: '#374151', lineHeight: 21 },
  ruleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 7 },
  ruleTextWrap: { flex: 1 },
  ruleTitle: { fontSize: 14, fontWeight: '600', color: '#111827' },
  ruleBody: { fontSize: 13, color: '#6b7280', lineHeight: 19, marginTop: 1 },
  footnote: { fontSize: 12, color: '#6b7280', lineHeight: 18, marginTop: 10, backgroundColor: '#f8fafc', padding: 10, borderRadius: 8 },
  paragraph: { fontSize: 13, color: '#374151', lineHeight: 20, marginBottom: 8 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#eff6ff', borderRadius: 12, paddingVertical: 13, borderWidth: 1, borderColor: '#bfdbfe' },
  linkBtnText: { fontSize: 15, fontWeight: '700', color: '#2563eb' },
  copyright: { fontSize: 12, color: '#9ca3af', textAlign: 'center', marginTop: 18, lineHeight: 18 },
});
