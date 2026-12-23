// Local-only notification scheduling for the Reminder Centre.
//
// Only opt-in, on-device daily reminders are used: no push tokens, no server
// registration and no delivery history. Dismissing a notification has no effect
// on tasks or on the recurring schedule.

import { useEffect } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { isValidReminderTime } from './gkRecall';
import type { GkRecallSettings } from './gkRecall';
import { mmkv } from './storage';
import { useAppStore } from '../store/useAppStore';

const CHANNEL_ID = 'revision-reminders';
const REMINDER_KIND = 'daily-reminder';
const REMINDER_ROUTE = '/study/reminders';
const REMINDER_SIGNATURE_KEY = 'reminder_schedule_signature_v1';

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

let configurePromise: Promise<void> | null = null;

/** Foreground presentation + Android channel. Safe to call more than once. */
export function configureNotifications(): Promise<void> {
  if (!configurePromise) {
    configurePromise = (async () => {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Revision reminders',
          importance: Notifications.AndroidImportance.DEFAULT,
          description: 'Daily GK Recall and Study Tracker reminder',
        }).catch(() => {});
      }
    })().catch(() => {});
  }
  return configurePromise;
}

export async function getNotificationPermission(): Promise<NotificationPermission> {
  try {
    const settings = await Notifications.getPermissionsAsync();
    if (settings.granted) return 'granted';
    if (settings.canAskAgain) return 'undetermined';
    return 'denied';
  } catch {
    return 'undetermined';
  }
}

/** Ask only when the user opts in. Returns true when notifications are allowed. */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const settings = await Notifications.requestPermissionsAsync();
    return settings.granted;
  } catch {
    return false;
  }
}

async function cancelScheduledReminders(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter(n => n.content.data?.kind === REMINDER_KIND)
        .map(n => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {}))
    );
  } catch {
    // Nothing scheduled or the module is unavailable: nothing to cancel.
  }
}

/**
 * Reconcile the OS schedule with the stored settings. Called on app start and
 * whenever the reminder toggle or time changes. Never writes progress state.
 * Runs are serialized so a startup sync cannot cancel a just-scheduled reminder.
 */
export function syncDailyReminder(
  settings: GkRecallSettings
): Promise<{ scheduled: boolean; permission: NotificationPermission }> {
  const run = syncQueue.then(
    () => performSync(settings),
    () => performSync(settings)
  );
  syncQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

let syncQueue: Promise<void> = Promise.resolve();

async function performSync(
  settings: GkRecallSettings
): Promise<{ scheduled: boolean; permission: NotificationPermission }> {
  await configureNotifications();
  await cancelScheduledReminders();
  const permission = await getNotificationPermission();
  if (!settings.reminderEnabled || permission !== 'granted' || !isValidReminderTime(settings.reminderTime)) {
    if (mmkv.getString(REMINDER_SIGNATURE_KEY) !== undefined) mmkv.remove(REMINDER_SIGNATURE_KEY);
    return { scheduled: false, permission };
  }
  const [hour, minute] = settings.reminderTime.split(':').map(Number);
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Revision reminder',
        body: 'GK Recall cards and Study Tracker revisions are waiting. Tap to continue.',
        data: { kind: REMINDER_KIND, route: REMINDER_ROUTE },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: CHANNEL_ID,
      },
    });
    const signature = settings.reminderTime;
    const previous = mmkv.getString(REMINDER_SIGNATURE_KEY) ?? null;
    if (previous !== signature) {
      useAppStore
        .getState()
        .logNotificationEvent(
          previous ? 'rescheduled' : 'scheduled',
          previous ? 'Daily reminder rescheduled' : 'Daily reminder scheduled',
          `Every day at ${signature}`,
          REMINDER_ROUTE
        );
      mmkv.set(REMINDER_SIGNATURE_KEY, signature);
    }
    return { scheduled: true, permission };
  } catch {
    return { scheduled: false, permission };
  }
}

/** Navigate to the Reminder Centre when a reminder notification is tapped. */
export function useNotificationTapNavigation(): void {
  useEffect(() => {
    const open = (route: unknown) => {
      if (typeof route !== 'string' || !route.startsWith('/')) return;
      useAppStore
        .getState()
        .logNotificationEvent('opened', 'Reminder opened', 'From a system notification', route);
      // Let the navigator mount before handling a cold-start notification tap.
      setTimeout(() => router.push(route as never), 0);
    };
    let mounted = true;
    void Notifications.getLastNotificationResponseAsync()
      .then(response => {
        if (!mounted || !response) return;
        open(response.notification.request.content.data?.route);
        Notifications.clearLastNotificationResponse();
      })
      .catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(response => {
      open(response.notification.request.content.data?.route);
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
}
