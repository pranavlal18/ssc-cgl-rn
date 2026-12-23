import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { formatNumber } from '../../lib/utils';
import { StreakFlame } from '../illustrations/StreakFlame';
import { homeTokens } from './homeTokens';

export function StatsCards({ streak, points }: { streak: number; points: number }) {
  const tokens = homeTokens(useTheme());
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      <View style={styles.card}>
        <Text style={styles.label}>Current Streak</Text>
        <View style={styles.valueRow}>
          <StreakFlame size={22} />
          <Text style={styles.value} numberOfLines={1}>
            {streak} Day{streak !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>Points</Text>
        <View style={styles.valueRow}>
          <Ionicons name="star" size={20} color={tokens.gold} />
          <Text style={styles.value} numberOfLines={1}>
            {formatNumber(points)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const createStyles = (t: AppTheme) => {
  const v = homeTokens(t);
  return {
    row: { flexDirection: 'row' as const, gap: 12, marginBottom: 16 },
    card: {
      flex: 1,
      minWidth: 0,
      padding: 14,
      backgroundColor: v.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: v.border,
      shadowColor: v.shadow,
      shadowOpacity: v.shadowOpacity,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 2,
    },
    label: { fontSize: 12, fontWeight: '600' as const, color: v.textSub, marginBottom: 6 },
    valueRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
    value: { flexShrink: 1, fontSize: 20, fontWeight: '800' as const, color: v.text },
  };
};
