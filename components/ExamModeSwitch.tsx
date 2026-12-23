import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { ActiveExamMode } from '../lib/stats';
import { AppTheme, useThemedStyles } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';

const OPTIONS: { id: ActiveExamMode; label: string }[] = [
  { id: 'ssc_cgl', label: 'SSC CGL' },
  { id: 'rrb_ntpc_sm', label: 'RRB NTPC / SM' },
  { id: 'both', label: 'Both' },
];

export function ExamModeSwitch() {
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const setExamProfile = useAppStore(s => s.setExamProfile);
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.wrap}>
      {OPTIONS.map(opt => {
        const active = activeExam === opt.id;
        return (
          <TouchableOpacity
            key={opt.id}
            style={[styles.pill, active && styles.pillActive]}
            onPress={() => setExamProfile({ activeExam: opt.id })}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.label, active && styles.labelActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  wrap: {
    flexDirection: 'row' as const,
    width: '100%' as const,
    backgroundColor: t.elevated,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: t.border,
  },
  pill: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 7,
    paddingHorizontal: 2,
    borderRadius: 9,
    alignItems: 'center' as const,
  },
  pillActive: {
    backgroundColor: t.card,
  },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: t.textSub,
  },
  labelActive: {
    color: t.primary,
    fontWeight: '700' as const,
  },
});
