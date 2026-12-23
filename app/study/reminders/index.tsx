import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { deriveReminders, type ReminderSummary } from '@/lib/reminders';
import { formatReminderTime, isValidReminderTime } from '@/lib/gkRecall';
import {
  getNotificationPermission,
  requestNotificationPermission,
  syncDailyReminder,
  type NotificationPermission,
} from '@/lib/notifications';
import { getTodayISO } from '@/lib/utils';

const TIME_PRESETS = ['07:00', '12:00', '18:00', '20:00', '21:00'];

function formatClock(time: string): string {
  return formatReminderTime(time);
}

function formatNextReminder(ts: number | null): string {
  if (!ts) return 'Reminders are off';
  const d = new Date(ts);
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  const day = sameDay ? 'Today' : 'Tomorrow';
  const hh = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, '0');
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${day} at ${h12}:${mm} ${hh < 12 ? 'AM' : 'PM'}`;
}

export default function ReminderCentreScreen() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const studyRecords = useAppStore(s => s.studyRecords);
  const gkCards = useAppStore(s => s.gkCards);
  const gkNewSeen = useAppStore(s => s.gkNewSeen);
  const gkSettings = useAppStore(s => s.gkSettings);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const setGkSettings = useAppStore(s => s.setGkSettings);

  const [summary, setSummary] = useState<ReminderSummary | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>('undetermined');

  const refresh = useCallback(async () => {
    setSummary(
      deriveReminders({
        todayISO: getTodayISO(),
        now: Date.now(),
        studyRecords,
        gkCards,
        gkNewSeen,
        gkSettings,
        activeExam,
      })
    );
    setPermission(await getNotificationPermission());
  }, [studyRecords, gkCards, gkNewSeen, gkSettings, activeExam]);

  useEffect(() => {
    let cancelled = false;
    // Defer so the effect never sets state synchronously.
    void Promise.resolve().then(() => {
      if (!cancelled) void refresh();
    });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  // Re-check permission after the user returns from system settings.
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void getNotificationPermission().then(setPermission);
    });
    return () => sub.remove();
  }, []);

  const toggleReminder = async () => {
    if (!gkSettings.reminderEnabled) {
      const allowed = await requestNotificationPermission();
      if (!allowed) {
        setPermission(await getNotificationPermission());
        Alert.alert(
          'Notifications are off',
          'Allow notifications in system settings to receive the daily reminder. The Reminder Centre still works without them.'
        );
        return;
      }
      const next = { ...gkSettings, reminderEnabled: true };
      setGkSettings({ reminderEnabled: true });
      const res = await syncDailyReminder(next);
      setPermission(res.permission);
    } else {
      const next = { ...gkSettings, reminderEnabled: false };
      setGkSettings({ reminderEnabled: false });
      const res = await syncDailyReminder(next);
      setPermission(res.permission);
    }
  };

  const pickTime = async (time: string) => {
    if (!isValidReminderTime(time)) return;
    setGkSettings({ reminderTime: time });
    if (gkSettings.reminderEnabled) {
      const res = await syncDailyReminder({ ...gkSettings, reminderTime: time });
      setPermission(res.permission);
    }
  };

  const permissionLabel =
    permission === 'granted'
      ? 'Allowed'
      : permission === 'denied'
        ? 'Blocked in system settings'
        : 'Not requested yet';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Reminder Centre' }} />

      <View style={styles.header}>
        <Text style={styles.title}>Reminder Centre</Text>
        <Text style={styles.subtitle}>
          Live revision tasks from Study Tracker and GK Recall. This is not a notification inbox.
        </Text>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary?.studyOverdue ?? 0}</Text>
            <Text style={styles.summaryLabel}>Overdue</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary?.studyDue ?? 0}</Text>
            <Text style={styles.summaryLabel}>Due today</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary?.gkDue ?? 0}</Text>
            <Text style={styles.summaryLabel}>GK due</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary?.gkNewLeft ?? 0}</Text>
            <Text style={styles.summaryLabel}>New left</Text>
          </View>
        </View>
        <View style={styles.nextRow}>
          <Ionicons name="alarm-outline" size={16} color={theme.primary} />
          <Text style={styles.nextText}>{formatNextReminder(summary?.nextReminderAt ?? null)}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tasks</Text>
        {summary && summary.items.length > 0 ? (
          summary.items.map(item => (
            <View key={item.id} style={styles.taskCard}>
              <View
                style={[
                  styles.taskDot,
                  {
                    backgroundColor:
                      item.urgency === 'overdue'
                        ? theme.danger
                        : item.urgency === 'due'
                          ? theme.warning
                          : theme.primary,
                  },
                ]}
              />
              <View style={styles.taskInfo}>
                <Text style={styles.taskTitle}>{item.title}</Text>
                <Text style={styles.taskDetail}>{item.detail}</Text>
              </View>
              <TouchableOpacity
                style={styles.continueBtn}
                onPress={() => router.push(item.route as any)}
                activeOpacity={0.8}
              >
                <Text style={styles.continueText}>Continue</Text>
                <Ionicons name="chevron-forward" size={14} color={theme.primary} />
              </TouchableOpacity>
            </View>
          ))
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="checkmark-circle" size={36} color={theme.success} />
            <Text style={styles.emptyTitle}>Nothing outstanding</Text>
            <Text style={styles.emptySub}>Revisions and recall cards appear here when they are due.</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Daily Reminder</Text>
        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <Ionicons name="notifications-outline" size={20} color={theme.primary} />
              <View>
                <Text style={styles.settingLabel}>Reminder notification</Text>
                <Text style={styles.settingSub}>Notifications: {permissionLabel}</Text>
              </View>
            </View>
            <Switch
              value={gkSettings.reminderEnabled}
              onValueChange={() => void toggleReminder()}
              thumbColor={theme.primary}
              trackColor={{ false: theme.border, true: theme.primaryBorder }}
            />
          </View>
          {permission === 'denied' ? (
            <TouchableOpacity
              style={styles.openSettingsBtn}
              onPress={() => void Linking.openSettings()}
              activeOpacity={0.8}
            >
              <Ionicons name="settings-outline" size={16} color={theme.primary} />
              <Text style={styles.openSettingsText}>Open system settings</Text>
            </TouchableOpacity>
          ) : null}
          <Text style={styles.timeLabel}>Reminder time</Text>
          <View style={styles.timeChips}>
            {TIME_PRESETS.map(time => {
              const active = gkSettings.reminderTime === time;
              return (
                <TouchableOpacity
                  key={time}
                  style={[styles.timeChip, active && styles.timeChipActive]}
                  onPress={() => void pickTime(time)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.timeChipText, active && styles.timeChipTextActive]}>
                    {formatClock(time)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.helperText}>
            One local notification per day at {formatClock(gkSettings.reminderTime)}. Dismissing it never
            completes a task or cancels the reminder.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 48 },
  header: { marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '700' as const, color: t.text },
  subtitle: { fontSize: 13, color: t.textSub, lineHeight: 19, marginTop: 4 },
  summaryCard: { backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border, padding: 14, marginBottom: 18 },
  summaryRow: { flexDirection: 'row' as const, gap: 8 },
  summaryItem: { flex: 1, alignItems: 'center' as const, paddingVertical: 6 },
  summaryValue: { fontSize: 22, fontWeight: '700' as const, color: t.text },
  summaryLabel: { fontSize: 11, color: t.textSub, marginTop: 2 },
  nextRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, borderTopWidth: 1, borderTopColor: t.border, marginTop: 10, paddingTop: 10 },
  nextText: { fontSize: 13, fontWeight: '600' as const, color: t.primary },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  taskCard: { flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12, marginBottom: 8 },
  taskDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  taskInfo: { flex: 1, marginRight: 8 },
  taskTitle: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  taskDetail: { fontSize: 12, color: t.textSub, marginTop: 2 },
  continueBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 2, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, backgroundColor: t.primarySoft },
  continueText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  emptyCard: { alignItems: 'center' as const, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 22 },
  emptyTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text, marginTop: 8 },
  emptySub: { fontSize: 12, color: t.textSub, textAlign: 'center' as const, marginTop: 4, lineHeight: 17 },
  settingCard: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 14 },
  settingRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 10 },
  settingLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, flexShrink: 1 },
  settingLabel: { fontSize: 14, fontWeight: '600' as const, color: t.text },
  settingSub: { fontSize: 11, color: t.textSub, marginTop: 2 },
  openSettingsBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, borderWidth: 1, borderColor: t.primaryBorder, backgroundColor: t.primarySoft, borderRadius: 10, paddingVertical: 9, marginTop: 10 },
  openSettingsText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  timeLabel: { fontSize: 12, fontWeight: '700' as const, color: t.textSub, marginTop: 14, marginBottom: 8 },
  timeChips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  timeChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.bg },
  timeChipActive: { backgroundColor: t.primary, borderColor: t.primary },
  timeChipText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  timeChipTextActive: { color: '#fff' },
  helperText: { fontSize: 11, color: t.textSub, lineHeight: 16, marginTop: 10 },
});
