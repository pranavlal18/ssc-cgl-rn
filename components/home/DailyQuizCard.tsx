import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import {
  DAILY_QUIZ_QUESTION_COUNT,
  DAILY_QUIZ_TIME_LIMIT_SEC,
} from '../../lib/mechanics';
import { QuizTarget } from '../illustrations/QuizTarget';
import { homeTokens } from './homeTokens';

export function DailyQuizCard({ done, onPress }: { done: boolean; onPress: () => void }) {
  const tokens = homeTokens(useTheme());
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Open Daily Quiz">
      {({ pressed }) => (
        <LinearGradient
          colors={tokens.blueGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.card, pressed && styles.pressed]}
        >
          <View style={styles.row}>
            <View style={styles.iconCircle}>
              <Ionicons name={done ? 'checkmark-circle' : 'calendar'} size={24} color="#fff" />
            </View>
            <View style={styles.body}>
              <Text style={styles.title}>Daily Quiz</Text>
              <Text style={styles.sub} numberOfLines={2}>
                {done
                  ? 'Completed today ✓'
                  : `${DAILY_QUIZ_QUESTION_COUNT} Questions · ${DAILY_QUIZ_TIME_LIMIT_SEC / 60} min · Extend your streak`}
              </Text>
              <View style={styles.cta}>
                <Text style={[styles.ctaText, { color: tokens.blueCtaText }]}>
                  {done ? 'Review Now' : 'Practice Now'}
                </Text>
                <Ionicons name="arrow-forward" size={13} color={tokens.blueCtaText} />
              </View>
            </View>
            <View style={styles.art}>
              <QuizTarget size={64} />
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
      borderRadius: 18,
      padding: 16,
      marginBottom: 16,
      shadowColor: v.shadow,
      shadowOpacity: v.shadowOpacity,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 3,
    },
    pressed: { opacity: 0.92 },
    row: { flexDirection: 'row' as const, alignItems: 'center' as const },
    iconCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      marginRight: 10,
    },
    body: { flex: 1, minWidth: 0 },
    title: { fontSize: 17, fontWeight: '800' as const, color: '#fff' },
    sub: { fontSize: 12, color: 'rgba(255,255,255,0.88)', marginTop: 2, lineHeight: 16 },
    cta: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
      gap: 4,
      backgroundColor: v.blueCtaBg,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
      marginTop: 9,
    },
    ctaText: { fontSize: 12, fontWeight: '800' as const },
    art: { marginLeft: 6 },
  };
};
