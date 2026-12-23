import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Linking,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { usePendingActivities } from '@/lib/usePendingActivities';
import { formatReminderTime, isValidReminderTime } from '@/lib/gkRecall';
import {
  getNotificationPermission,
  requestNotificationPermission,
  syncDailyReminder,
  type NotificationPermission,
} from '@/lib/notifications';
import {
  MAX_NOTIFICATION_EVENTS,
  type NotificationEvent,
  type NotificationEventKind,
} from '@/lib/reminders';

const TIME_PRESETS = ['07:00', '12:00', '18:00', '20:00', '21:00'];
const HISTORY_SHOWN = 10;

const EVENT_ICONS: Record<NotificationEventKind, keyof typeof Ionicons.glyphMap> = {
  scheduled: 'alarm-outline',
  rescheduled: 'refresh-outline',
  opened: 'notifications-outline',
  'activity-completed': 'checkmark-circle-outline',
};

function relativeTime(at: number, now: number): string {
  const diff = Math.max(0, now - at);
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  const days = Math.floor(diff / 86_400_000);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  const d = new Date(at);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

function formatNextReminder(ts: number | null): string {
  if (!ts) return 'Reminders are off';
  const d = new Date(ts);
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  const hh = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, '0');
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${sameDay ? 'Today' : 'Tomorrow'} at ${h12}:${mm} ${hh < 12 ? 'AM' : 'PM'}`;
}

export default function ReminderCentreScreen() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { summary, plan, planIncomplete, count, gkSession, nowMs } = usePendingActivities();
  const gkSettings = useAppStore(s => s.gkSettings);
  const setGkSettings = useAppStore(s => s.setGkSettings);
  const notificationHistory = useAppStore(s => s.notificationHistory);
  const clearNotificationHistory = useAppStore(s => s.clearNotificationHistory);

  const [permission, setPermission] = useState<NotificationPermission>('undetermined');
  const [customTime, setCustomTime] = useState('');

  const refreshPermission = useCallback(async () => {
    setPermission(await getNotificationPermission());
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Defer so the effect never sets state synchronously.
    void Promise.resolve().then(() => {
      if (!cancelled) void refreshPermission();
    });
    return () => {
      cancelled = true;
    };
  }, [refreshPermission]);

  // Re-check permission after returning from system settings.
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void refreshPermission();
    });
    return () => sub.remove();
  }, [refreshPermission]);

  const toggleReminder = async () => {
    if (!gkSettings.reminderEnabled) {
      const allowed = await requestNotificationPermission();
      if (!allowed) {
        await refreshPermission();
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
    if (!isValidReminderTime(time)) {
      Alert.alert('Invalid time', 'Use 24-hour HH:MM, for example 20:00.');
      return;
    }
    setGkSettings({ reminderTime: time });
    setCustomTime('');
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

  const shownHistory = notificationHistory.slice(0, HISTORY_SHOWN);
  const openEvent = (event: NotificationEvent) => {
    if (event.route) router.push(event.route as never);
  };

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
        <View style={styles.summaryGrid}>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, summary.studyOverdue > 0 && styles.summaryValueDanger]}>
              {summary.studyOverdue}
            </Text>
            <Text style={styles.summaryLabel}>Overdue chapters</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary.studyDue}</Text>
            <Text style={styles.summaryLabel}>Revisions due</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, summary.gkDue > 0 && styles.summaryValueWarn]}>
              {summary.gkDue}
            </Text>
            <Text style={styles.summaryLabel}>
              GK due{summary.gkOverdue > 0 ? ` · ${summary.gkOverdue} overdue` : ''}
            </Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{planIncomplete}</Text>
            <Text style={styles.summaryLabel}>Plan left</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary.gkNewLeft}</Text>
            <Text style={styles.summaryLabel}>New cards left</Text>
          </View>
        </View>
        <View style={styles.summaryFooter}>
          <Ionicons name="alarm-outline" size={16} color={theme.primary} />
          <Text style={styles.summaryFooterText}>{formatNextReminder(summary.nextReminderAt)}</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{count} pending</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Today’s pending activities</Text>
        {summary.items.length > 0 ? (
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
                onPress={() => router.push(item.route as never)}
                activeOpacity={0.8}
              >
                <Text style={styles.continueText}>Continue</Text>
                <Ionicons name="chevron-forward" size={14} color={theme.primary} />
              </TouchableOpacity>
            </View>
          ))
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="checkmark-circle" size={32} color={theme.success} />
            <Text style={styles.emptyTitle}>Nothing due</Text>
            <Text style={styles.emptySub}>New revisions and recall cards appear here when they are due.</Text>
          </View>
        )}

        <Text style={styles.subHeading}>Today’s study plan</Text>
        {plan && plan.incomplete.length > 0 ? (
          plan.incomplete.slice(0, 6).map(item => (
            <TouchableOpacity
              key={item.key}
              style={styles.planRow}
              onPress={() => router.push(item.route as never)}
              activeOpacity={0.8}
            >
              <View style={[styles.planIcon, { backgroundColor: `${item.subjectColor}1a` }]}>
                <Ionicons name="book-outline" size={18} color={item.subjectColor} />
              </View>
              <View style={styles.planInfo}>
                <Text style={styles.planTitle} numberOfLines={1}>
                  {item.chapterName}
                </Text>
                <Text style={styles.planMeta} numberOfLines={1}>
                  {item.subjectLabel} · {item.label} · ~{item.estMinutes} min
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
            </TouchableOpacity>
          ))
        ) : (
          <Text style={styles.inlineEmpty}>
            {plan ? 'All planned chapters are done for today.' : 'The study plan loads with the content.'}
          </Text>
        )}
        {planIncomplete > 6 ? (
          <TouchableOpacity style={styles.moreBtn} onPress={() => router.push('/study/tracker' as never)}>
            <Text style={styles.moreText}>View all {planIncomplete} plan items in Study Tracker</Text>
          </TouchableOpacity>
        ) : null}

        <Text style={styles.subHeading}>GK Recall</Text>
        <View style={styles.taskCard}>
          <View style={[styles.taskDot, { backgroundColor: theme.primary }]} />
          <View style={styles.taskInfo}>
            <Text style={styles.taskTitle}>
              {gkSession && gkSession.index < gkSession.cards.length
                ? 'Session in progress'
                : gkSession
                  ? 'Last batch complete'
                  : 'No active session'}
            </Text>
            <Text style={styles.taskDetail}>
              {gkSession
                ? `${Math.min(gkSession.index, gkSession.cards.length)} of ${gkSession.cards.length} cards done · ${summary.gkNewLeft} new left today`
                : `${summary.gkNewLeft} new cards available today`}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.continueBtn}
            onPress={() => router.push('/study/gk-recall' as never)}
            activeOpacity={0.8}
          >
            <Text style={styles.continueText}>
              {gkSession && gkSession.index < gkSession.cards.length ? 'Resume' : 'Open'}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={theme.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Daily reminder</Text>
        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <Ionicons name="notifications-outline" size={20} color={theme.primary} />
              <View style={styles.settingTextWrap}>
                <Text style={styles.settingLabel}>Reminder notification</Text>
                <Text style={styles.settingSub}>
                  {gkSettings.reminderEnabled ? 'Enabled' : 'Disabled'} · Notifications: {permissionLabel}
                </Text>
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
            <>
              <Text style={styles.deniedText}>
                Notifications are blocked for SSC Mock. The daily reminder cannot appear until you allow
                them in system settings. Study tasks and the Centre keep working without it.
              </Text>
              <TouchableOpacity
                style={styles.openSettingsBtn}
                onPress={() => void Linking.openSettings()}
                activeOpacity={0.8}
              >
                <Ionicons name="settings-outline" size={16} color={theme.primary} />
                <Text style={styles.openSettingsText}>Open system settings</Text>
              </TouchableOpacity>
            </>
          ) : null}
          <Text style={styles.timeLabel}>Reminder time · {formatReminderTime(gkSettings.reminderTime)}</Text>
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
                    {formatReminderTime(time)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.customTimeRow}>
            <TextInput
              style={styles.timeInput}
              value={customTime}
              onChangeText={setCustomTime}
              placeholder="HH:MM"
              placeholderTextColor={theme.textMuted}
              maxLength={5}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={styles.timeSetBtn}
              onPress={() => void pickTime(customTime)}
              activeOpacity={0.8}
            >
              <Text style={styles.timeSetText}>Set time</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.helperText}>
            One local notification per day. Dismissing it never completes a task or cancels the
            reminder. Scheduling is independent of the tasks shown above.
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.historyHeader}>
          <Text style={styles.sectionTitle}>Reminder activity</Text>
          {notificationHistory.length > 0 ? (
            <TouchableOpacity
              onPress={() => clearNotificationHistory()}
              accessibilityLabel="Clear reminder activity history"
              activeOpacity={0.8}
            >
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <Text style={styles.historyHint}>
          In-app events only. This does not show whether a system notification was delivered, read or
          dismissed.
        </Text>
        {shownHistory.length > 0 ? (
          shownHistory.map(event => (
            <TouchableOpacity
              key={event.id}
              style={styles.eventRow}
              onPress={() => openEvent(event)}
              disabled={!event.route}
              activeOpacity={0.8}
            >
              <View style={styles.eventIcon}>
                <Ionicons name={EVENT_ICONS[event.kind]} size={16} color={theme.primary} />
              </View>
              <View style={styles.eventInfo}>
                <Text style={styles.eventTitle} numberOfLines={1}>
                  {event.title}
                </Text>
                {event.detail ? (
                  <Text style={styles.eventDetail} numberOfLines={1}>
                    {event.detail}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.eventTime}>{relativeTime(event.at, nowMs)}</Text>
              {event.route ? <Ionicons name="chevron-forward" size={14} color={theme.textMuted} /> : null}
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="notifications-off-outline" size={30} color={theme.textMuted} />
            <Text style={styles.emptyTitle}>No reminder activity yet</Text>
            <Text style={styles.emptySub}>
              Scheduling, opening a reminder and finishing a batch appear here.
            </Text>
          </View>
        )}
        {notificationHistory.length > HISTORY_SHOWN ? (
          <Text style={styles.historyMore}>
            Showing the latest {HISTORY_SHOWN} of up to {MAX_NOTIFICATION_EVENTS} saved events.
          </Text>
        ) : null}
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
  summaryGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const },
  summaryItem: { width: '33.33%' as const, alignItems: 'center' as const, paddingVertical: 5 },
  summaryValue: { fontSize: 20, fontWeight: '700' as const, color: t.text },
  summaryValueDanger: { color: t.danger },
  summaryValueWarn: { color: t.warning },
  summaryLabel: { fontSize: 10, color: t.textSub, marginTop: 2, textAlign: 'center' as const },
  summaryFooter: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, borderTopWidth: 1, borderTopColor: t.border, marginTop: 10, paddingTop: 10 },
  summaryFooterText: { fontSize: 12, fontWeight: '600' as const, color: t.primary },
  countPill: { backgroundColor: t.primarySoft, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, borderColor: t.primaryBorder },
  countPillText: { fontSize: 10, fontWeight: '700' as const, color: t.primary },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  subHeading: { fontSize: 13, fontWeight: '700' as const, color: t.textSub, marginTop: 14, marginBottom: 8 },
  taskCard: { flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12, marginBottom: 8 },
  taskDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  taskInfo: { flex: 1, marginRight: 8 },
  taskTitle: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  taskDetail: { fontSize: 12, color: t.textSub, marginTop: 2 },
  continueBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 2, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, backgroundColor: t.primarySoft },
  continueText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  emptyCard: { alignItems: 'center' as const, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 20 },
  emptyTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text, marginTop: 8 },
  emptySub: { fontSize: 12, color: t.textSub, textAlign: 'center' as const, marginTop: 4, lineHeight: 17 },
  inlineEmpty: { fontSize: 12, color: t.textSub, lineHeight: 17 },
  planRow: { flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: t.card, borderRadius: 10, borderWidth: 1, borderColor: t.border, padding: 10, marginBottom: 6 },
  planIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 10 },
  planInfo: { flex: 1, marginRight: 8 },
  planTitle: { fontSize: 13, fontWeight: '600' as const, color: t.text },
  planMeta: { fontSize: 11, color: t.textSub, marginTop: 1 },
  moreBtn: { paddingVertical: 6 },
  moreText: { fontSize: 12, fontWeight: '600' as const, color: t.primary },
  settingCard: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 14 },
  settingRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 10 },
  settingLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, flexShrink: 1 },
  settingTextWrap: { flexShrink: 1 },
  settingLabel: { fontSize: 14, fontWeight: '600' as const, color: t.text },
  settingSub: { fontSize: 11, color: t.textSub, marginTop: 2 },
  deniedText: { fontSize: 11, color: t.warning, lineHeight: 16, marginTop: 10 },
  openSettingsBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, borderWidth: 1, borderColor: t.primaryBorder, backgroundColor: t.primarySoft, borderRadius: 10, paddingVertical: 9, marginTop: 10 },
  openSettingsText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  timeLabel: { fontSize: 12, fontWeight: '700' as const, color: t.textSub, marginTop: 14, marginBottom: 8 },
  timeChips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  timeChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.bg },
  timeChipActive: { backgroundColor: t.primary, borderColor: t.primary },
  timeChipText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  timeChipTextActive: { color: '#fff' },
  customTimeRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, marginTop: 10 },
  timeInput: { flex: 1, backgroundColor: t.bg, borderWidth: 1, borderColor: t.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: t.text },
  timeSetBtn: { backgroundColor: t.primarySoft, borderWidth: 1, borderColor: t.primaryBorder, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  timeSetText: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  helperText: { fontSize: 11, color: t.textSub, lineHeight: 16, marginTop: 10 },
  historyHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  clearText: { fontSize: 13, fontWeight: '700' as const, color: t.danger, marginBottom: 10 },
  historyHint: { fontSize: 11, color: t.textSub, lineHeight: 16, marginTop: -4, marginBottom: 10 },
  eventRow: { flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: t.card, borderRadius: 10, borderWidth: 1, borderColor: t.border, padding: 10, marginBottom: 6 },
  eventIcon: { width: 30, height: 30, borderRadius: 8, backgroundColor: t.primarySoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 10 },
  eventInfo: { flex: 1, marginRight: 8 },
  eventTitle: { fontSize: 13, fontWeight: '600' as const, color: t.text },
  eventDetail: { fontSize: 11, color: t.textSub, marginTop: 1 },
  eventTime: { fontSize: 10, color: t.textMuted, marginRight: 4 },
  historyMore: { fontSize: 11, color: t.textMuted, textAlign: 'center' as const, marginTop: 4 },
});
