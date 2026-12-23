import React, { useEffect } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import {
  dueGkQidsForExam,
  formatReminderTime,
  newGkRemaining,
  type GkGrade,
} from '@/lib/gkRecall';
import { getTodayISO } from '@/lib/utils';

const GRADES: { id: GkGrade; label: string; hint: string; color: string }[] = [
  { id: 'again', label: 'Again', hint: '10 min', color: '#dc2626' },
  { id: 'hard', label: 'Hard', hint: 'shorter', color: '#d97706' },
  { id: 'good', label: 'Good', hint: 'next box', color: '#2563eb' },
  { id: 'easy', label: 'Easy', hint: 'skip ahead', color: '#059669' },
];

export default function GkRecallScreen() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const gkCards = useAppStore(s => s.gkCards);
  const gkSettings = useAppStore(s => s.gkSettings);
  const gkNewSeen = useAppStore(s => s.gkNewSeen);
  const gkSession = useAppStore(s => s.gkSession);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const startGkSession = useAppStore(s => s.startGkSession);
  const revealGkAnswer = useAppStore(s => s.revealGkAnswer);
  const gradeGkSessionCard = useAppStore(s => s.gradeGkSessionCard);

  const today = getTodayISO();
  const dueNow = gkSession ? dueGkQidsForExam(gkCards, gkSession.updatedAt, activeExam).length : 0;
  const newLeft = newGkRemaining(gkSettings, gkNewSeen[today] ?? 0);

  useEffect(() => {
    if (gkSession) return;
    let cancelled = false;
    // Defer so the effect never updates the store synchronously.
    void Promise.resolve().then(() => {
      if (!cancelled) startGkSession(getTodayISO(), Date.now());
    });
    return () => {
      cancelled = true;
    };
  }, [gkSession, startGkSession]);

  const finished = !!gkSession && gkSession.index >= gkSession.cards.length;
  const current = gkSession && !finished ? gkSession.cards[gkSession.index] : null;
  const isNew = current ? !gkCards[current.qid] : false;
  const nothingLeft = dueNow === 0 && newLeft === 0;
  const grades = gkSession?.grades ?? { again: 0, hard: 0, good: 0, easy: 0 };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'GK Recall' }} />

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{dueNow}</Text>
          <Text style={styles.statLabel}>Due now</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{newLeft}</Text>
          <Text style={styles.statLabel}>New left</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {gkSettings.reminderEnabled ? formatReminderTime(gkSettings.reminderTime) : 'Off'}
          </Text>
          <Text style={styles.statLabel}>Reminder</Text>
        </View>
      </View>

      {finished ? (
        <View style={styles.card}>
          <Ionicons
            name={(gkSession?.cards.length ?? 0) > 0 ? 'checkmark-done-circle' : 'cafe-outline'}
            size={44}
            color={theme.success}
          />
          <Text style={styles.doneTitle}>
            {(gkSession?.cards.length ?? 0) > 0 ? 'Batch complete' : 'All caught up'}
          </Text>
          <Text style={styles.doneSub}>
            {(gkSession?.cards.length ?? 0) > 0
              ? `Reviewed ${gkSession?.cards.length} card${gkSession?.cards.length === 1 ? '' : 's'} · ${grades.again} again, ${grades.hard} hard, ${grades.good} good, ${grades.easy} easy.`
              : 'No cards are due right now and today’s new-card limit is reached. Come back later.'}
          </Text>
          {grades.again > 0 ? (
            <Text style={styles.doneHint}>
              “Again” cards return in {gkSettings.againDelayMinutes} minutes.
            </Text>
          ) : null}
          <View style={styles.doneStats}>
            <Text style={styles.doneStat}>{dueNow} due now</Text>
            <Text style={styles.doneStat}>{newLeft} new left today</Text>
          </View>
          <TouchableOpacity
            style={[styles.primaryBtn, nothingLeft && styles.primaryBtnDisabled]}
            onPress={() => startGkSession(getTodayISO(), Date.now(), true)}
            disabled={nothingLeft}
            activeOpacity={0.85}
          >
            <Ionicons name="refresh" size={18} color="#fff" />
            <Text style={styles.primaryBtnText}>
              {nothingLeft ? 'Nothing left for now' : 'Start another batch'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : current && gkSession ? (
        <>
          <View style={styles.progressRow}>
            <Text style={styles.progressText}>
              Card {gkSession.index + 1} / {gkSession.cards.length}
            </Text>
            <View style={[styles.badge, isNew ? styles.badgeNew : styles.badgeDue]}>
              <Text style={[styles.badgeText, isNew ? styles.badgeTextNew : styles.badgeTextDue]}>
                {isNew ? 'NEW' : 'DUE'}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.chapter}>{current.chapterTitle}</Text>
            <Text style={styles.question}>{current.q}</Text>
          </View>

          {gkSession.revealed ? (
            <View style={[styles.card, styles.answerCard]}>
              <Text style={styles.answerLabel}>Answer</Text>
              <Text style={styles.answer}>{current.a}</Text>
            </View>
          ) : null}

          {!gkSession.revealed ? (
            <TouchableOpacity style={styles.primaryBtn} onPress={revealGkAnswer} activeOpacity={0.85}>
              <Ionicons name="eye-outline" size={18} color="#fff" />
              <Text style={styles.primaryBtnText}>Show answer</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.gradeGrid}>
              {GRADES.map(g => (
                <TouchableOpacity
                  key={g.id}
                  style={[styles.gradeBtn, { backgroundColor: g.color }]}
                  onPress={() => gradeGkSessionCard(g.id)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.gradeLabel}>{g.label}</Text>
                  <Text style={styles.gradeHint}>
                    {g.id === 'again' ? `${gkSettings.againDelayMinutes} min` : g.hint}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </>
      ) : (
        <View style={styles.card}>
          <Ionicons name="sparkles-outline" size={44} color={theme.primary} />
          <Text style={styles.doneTitle}>Nothing to review yet</Text>
          <Text style={styles.doneSub}>
            New cards are introduced as you study one-liners. Come back after your next batch becomes due.
          </Text>
        </View>
      )}

      <Text style={styles.footnote}>
        Cards are scheduled from your grades. Your progress is saved automatically and is only stored on this device.
      </Text>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 48 },
  statsRow: { flexDirection: 'row' as const, gap: 10, marginBottom: 14 },
  statCard: { flex: 1, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, paddingVertical: 12, alignItems: 'center' as const },
  statValue: { fontSize: 18, fontWeight: '700' as const, color: t.text },
  statLabel: { fontSize: 11, color: t.textSub, marginTop: 3 },
  card: { backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border, padding: 18, alignItems: 'center' as const, marginBottom: 12 },
  chapter: { fontSize: 12, fontWeight: '700' as const, color: t.primary, marginBottom: 10, textTransform: 'uppercase' as const, letterSpacing: 0.4 },
  question: { fontSize: 19, fontWeight: '600' as const, color: t.text, lineHeight: 28, textAlign: 'center' as const },
  answerCard: { alignItems: 'flex-start' as const, backgroundColor: t.successSoft, borderColor: t.successBorder },
  answerLabel: { fontSize: 11, fontWeight: '700' as const, color: t.success, letterSpacing: 0.5, marginBottom: 6 },
  answer: { fontSize: 17, color: t.text, lineHeight: 25 },
  progressRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, marginBottom: 10 },
  progressText: { fontSize: 13, fontWeight: '600' as const, color: t.textSub },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, borderWidth: 1 },
  badgeNew: { backgroundColor: t.primarySoft, borderColor: t.primaryBorder },
  badgeDue: { backgroundColor: t.warningSoft, borderColor: t.warningBorder },
  badgeText: { fontSize: 10, fontWeight: '800' as const, letterSpacing: 0.6 },
  badgeTextNew: { color: t.primary },
  badgeTextDue: { color: t.warning },
  primaryBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.primary, paddingVertical: 14, borderRadius: 12, marginTop: 2 },
  primaryBtnDisabled: { backgroundColor: t.primaryBorder, opacity: 0.7 },
  primaryBtnText: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
  gradeGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 10 },
  gradeBtn: { width: '47%' as const, flexGrow: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' as const },
  gradeLabel: { fontSize: 15, fontWeight: '800' as const, color: '#fff' },
  gradeHint: { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  doneTitle: { fontSize: 18, fontWeight: '700' as const, color: t.text, marginTop: 10 },
  doneSub: { fontSize: 13, color: t.textSub, lineHeight: 19, textAlign: 'center' as const, marginTop: 6 },
  doneHint: { fontSize: 12, color: t.warning, marginTop: 8, textAlign: 'center' as const },
  doneStats: { flexDirection: 'row' as const, gap: 14, marginTop: 12, marginBottom: 4 },
  doneStat: { fontSize: 12, fontWeight: '600' as const, color: t.primary },
  footnote: { fontSize: 11, color: t.textMuted, lineHeight: 16, textAlign: 'center' as const, marginTop: 8 },
});
