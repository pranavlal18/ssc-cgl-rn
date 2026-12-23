import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { progressLabel, progressPercent } from '../../lib/homeMetrics';
import { StudyChecklist } from '../illustrations/StudyChecklist';
import { homeTokens } from './homeTokens';

export function StudyTrackerCard({
  studied,
  total,
  onPress,
}: {
  studied: number;
  total: number;
  onPress: () => void;
}) {
  const tokens = homeTokens(useTheme());
  const styles = useThemedStyles(createStyles);
  const width = `${progressPercent(studied, total)}%` as const;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Open Study Tracker">
      {({ pressed }) => (
        <LinearGradient
          colors={tokens.lavenderGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.card, pressed && styles.pressed]}
        >
          <View style={styles.left}>
            <View style={styles.illustrationCircle}>
              <StudyChecklist size={52} />
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.body}>
            <Text style={styles.title}>Study Tracker</Text>
            <Text style={styles.sub}>Plan, study, revise & track progress</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width }]} />
            </View>
            <Text style={styles.progressText}>{progressLabel(studied, total)}</Text>
            <View style={styles.cta}>
              <Text style={styles.ctaText}>View Plan</Text>
              <Ionicons name="chevron-forward" size={13} color="#fff" />
            </View>
          </View>
        </LinearGradient>
      )}
    </Pressable>
  );
}

const createStyles = (t: AppTheme) => {
  const v = homeTokens(t);
  return {
    card: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: v.lavenderBorder,
      padding: 14,
      marginBottom: 16,
      shadowColor: '#7C3AED',
      shadowOpacity: 0.14,
      shadowRadius: 9,
      shadowOffset: { width: 0, height: 4 },
      elevation: 3,
    },
    pressed: { opacity: 0.94 },
    left: { alignItems: 'center' as const, justifyContent: 'center' as const },
    illustrationCircle: {
      width: 62,
      height: 62,
      borderRadius: 31,
      backgroundColor: 'rgba(255,255,255,0.55)',
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      borderWidth: 1,
      borderColor: '#DDD6FE',
    },
    divider: { width: 1, alignSelf: 'stretch' as const, backgroundColor: '#D8CCFF', marginHorizontal: 12 },
    body: { flex: 1, minWidth: 0 },
    title: { fontSize: 16, fontWeight: '800' as const, color: v.lavenderTitle },
    sub: { fontSize: 12, color: v.lavenderSub, marginTop: 2, lineHeight: 16 },
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: v.lavenderTrack,
      overflow: 'hidden' as const,
      marginTop: 10,
    },
    fill: { height: '100%' as const, borderRadius: 3, backgroundColor: v.lavenderFill },
    progressText: { fontSize: 11, fontWeight: '600' as const, color: v.lavenderSub, marginTop: 5 },
    cta: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
      gap: 3,
      backgroundColor: v.lavenderCta,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 7,
      marginTop: 9,
    },
    ctaText: { fontSize: 12, fontWeight: '700' as const, color: '#fff' },
  };
};
