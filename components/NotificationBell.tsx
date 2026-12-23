import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../lib/theme';
import { usePendingActivities } from '../lib/usePendingActivities';

/**
 * Home header bell: opens the Reminder Centre and badges the number of
 * actionable pending study activities (not OS notifications received).
 */
export function NotificationBell() {
  const router = useRouter();
  const theme = useTheme();
  const { count } = usePendingActivities();
  const label =
    count > 0
      ? `Open Reminder Centre, ${count} pending ${count === 1 ? 'activity' : 'activities'}`
      : 'Open Reminder Centre';

  return (
    <TouchableOpacity
      style={styles.wrap}
      onPress={() => router.push('/study/reminders' as never)}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      activeOpacity={0.8}
    >
      <Ionicons name="notifications-outline" size={22} color={theme.headerText} />
      {count > 0 ? (
        <View style={[styles.badge, { backgroundColor: theme.danger }]}>
          <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    marginRight: 6,
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
  },
});
