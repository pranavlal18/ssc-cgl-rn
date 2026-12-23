import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { GrowthChart } from '../illustrations/GrowthChart';
import { homeTokens } from './homeTokens';

export function ImproveCard({ onPress }: { onPress: () => void }) {
  const tokens = homeTokens(useTheme());
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open Improve"
      style={styles.wrap}
    >
      {({ pressed }) => (
        <LinearGradient
          colors={tokens.tealGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.card, pressed && styles.pressed]}
        >
          <View pointerEvents="none" style={styles.clip}>
            <View style={styles.glow} />
            <View style={styles.glowTop} />
          </View>
          <View style={styles.body}>
            <Text style={styles.title}>Improve</Text>
            <Text style={styles.sub}>Weak areas · Exam pattern · Shortcuts</Text>
            <View style={styles.cta}>
              <Text style={styles.ctaText}>Focus Now</Text>
              <Ionicons name="arrow-forward" size={13} color="#065F46" />
            </View>
          </View>
          <View style={styles.art}>
            <GrowthChart width={82} height={64} />
          </View>
        </LinearGradient>
      )}
    </Pressable>
  );
}

const createStyles = (t: AppTheme) => {
  const v = homeTokens(t);
  return {
    wrap: {
      borderRadius: 18,
      marginBottom: 18,
      shadowColor: '#0F766E',
      shadowOpacity: 0.24,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    },
    card: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: v.tealBorder,
      padding: 16,
      overflow: 'hidden' as const,
    },
    pressed: { opacity: 0.94 },
    clip: { ...({ position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 }), overflow: 'hidden' as const },
    glow: { position: 'absolute' as const, right: -54, bottom: -62, width: 190, height: 160, borderRadius: 95, backgroundColor: 'rgba(16,185,129,0.20)' },
    glowTop: { position: 'absolute' as const, left: -44, top: -52, width: 140, height: 120, borderRadius: 70, backgroundColor: 'rgba(45,212,191,0.12)' },
    body: { flex: 1, minWidth: 0, marginRight: 8 },
    title: { fontSize: 18, fontWeight: '800' as const, color: '#FFFFFF' },
    sub: { fontSize: 12, color: v.tealSub, marginTop: 3, lineHeight: 16 },
    cta: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
      gap: 4,
      backgroundColor: v.tealCtaBg,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 7,
      marginTop: 10,
    },
    ctaText: { fontSize: 12, fontWeight: '800' as const, color: v.tealCtaText },
    art: { alignItems: 'center' as const, justifyContent: 'center' as const },
  };
};
