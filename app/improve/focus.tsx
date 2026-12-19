import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { isValidISODate, rankWeakChapters, rankWeakSections } from '../../lib/stats';
import { formatMinutesLabel, getTodayFocus } from '../../lib/strategy';
import { getTodayISO } from '../../lib/utils';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';

type IoniconName = keyof typeof Ionicons.glyphMap;

function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function FocusScreen() {
  const router = useRouter();
  const chapterStats = useAppStore(s => s.chapterStats);
  const mistakes = useAppStore(s => s.mistakes);
  const examHistory = useAppStore(s => s.examHistory);
  const examProfile = useAppStore(s => s.examProfile);
  const focusDone = useAppStore(s => s.focusDone);
  const dailyQuizDone = useAppStore(s => s.dailyQuizDone);
  const setExamProfile = useAppStore(s => s.setExamProfile);
  const toggleFocusTask = useAppStore(s => s.toggleFocusTask);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const today = getTodayISO();
  const [dateText, setDateText] = useState(examProfile.examDate ?? '');

  const weakChapters = useMemo(
    () => rankWeakChapters({ chapterStats, mistakes }, 10),
    [chapterStats, mistakes]
  );
  const weakSections = useMemo(() => rankWeakSections(examHistory, 5), [examHistory]);
  const mistakesCount = useMemo(() => Object.keys(mistakes).length, [mistakes]);

  const focus = useMemo(
    () =>
      getTodayFocus({
        dateISO: today,
        profile: { ...examProfile, examDate: examProfile.examDate },
        weakChapters,
        weakSections,
        mistakesCount,
        dailyQuizDoneToday: dailyQuizDone === today,
      }),
    [today, examProfile, weakChapters, weakSections, mistakesCount, dailyQuizDone]
  );

  const doneIds = focusDone[today] ?? [];
  const doneCount = focus.tasks.filter(t => doneIds.includes(t.id)).length;
  const allDone = doneCount >= focus.tasks.length;

  const trimmedDate = dateText.trim();
  const dateInvalid = trimmedDate.length > 0 && !isValidISODate(trimmedDate);

  const applyDate = (value: string) => {
    const clean = value.trim();
    if (clean.length === 0) {
      setExamProfile({ examDate: null });
      setDateText('');
      return;
    }
    if (isValidISODate(clean)) {
      setExamProfile({ examDate: clean });
      setDateText(clean);
    }
  };

  const quickPick = (days: number | null) => {
    if (days === null) {
      setExamProfile({ examDate: null });
      setDateText('');
      return;
    }
    const iso = addDaysISO(days);
    setExamProfile({ examDate: iso });
    setDateText(iso);
  };

  const stepMinutes = (delta: number) => {
    setExamProfile({
      dailyMinutes: Math.max(10, Math.min(240, examProfile.dailyMinutes + delta)),
    });
  };

  const activeTarget =
    examProfile.activeExam === 'rrb_ntpc_sm' ? examProfile.rrbCbt1Target : examProfile.sscTarget;
  const activeTargetMax = examProfile.activeExam === 'rrb_ntpc_sm' ? 100 : 200;

  const stepTarget = (delta: number) => {
    const next = Math.max(0, Math.min(activeTargetMax, activeTarget + delta));
    if (examProfile.activeExam === 'rrb_ntpc_sm') {
      setExamProfile({ rrbCbt1Target: next });
    } else {
      setExamProfile({ sscTarget: next });
    }
  };

  let countdownHeadline = 'Set your exam date';
  let countdownSub = `Add your ${examProfile.activeExam === 'rrb_ntpc_sm' ? 'RRB NTPC' : 'target'} exam date to get a countdown and a day plan.`;
  let countdownUrgent = false;
  if (focus.daysLeft !== null) {
    if (focus.examDatePassed) {
      countdownHeadline = 'Exam date has passed';
      countdownSub = 'Update your exam date in the plan below.';
    } else if (focus.daysLeft === 0) {
      countdownHeadline = 'Exam day is today';
      countdownSub = 'Stay calm, revise your mistakes and shortcuts.';
      countdownUrgent = true;
    } else {
      countdownHeadline = `${focus.daysLeft} day${focus.daysLeft === 1 ? '' : 's'} to go`;
      countdownSub = `Exam on ${examProfile.examDate} · study ${formatMinutesLabel(examProfile.dailyMinutes)} a day`;
      countdownUrgent = focus.daysLeft <= 14;
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.countdownCard, countdownUrgent && styles.countdownUrgent]}>
        <View style={styles.countdownIcon}>
          <Ionicons name="calendar-number-outline" size={24} color="#fff" />
        </View>
        <View style={styles.countdownText}>
          <Text style={styles.countdownHeadline}>{countdownHeadline}</Text>
          <Text style={styles.countdownSub}>{countdownSub}</Text>
        </View>
      </View>

      {/* Plan inputs */}
      <View style={styles.planCard}>
        <View style={styles.planHeader}>
          <Ionicons name="options-outline" size={18} color={theme.primaryText} />
          <Text style={styles.planTitle}>Your exam plan</Text>
        </View>

        <Text style={styles.fieldLabel}>Exam date (YYYY-MM-DD)</Text>
        <View style={styles.dateRow}>
          <TextInput
            style={[styles.dateInput, dateInvalid && styles.dateInputError]}
            value={dateText}
            onChangeText={setDateText}
            onBlur={() => applyDate(dateText)}
            onSubmitEditing={() => applyDate(dateText)}
            placeholder={addDaysISO(60)}
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={[styles.saveBtn, dateInvalid && styles.saveBtnDisabled]}
            onPress={() => applyDate(dateText)}
            disabled={dateInvalid}
            activeOpacity={0.8}
          >
            <Text style={styles.saveBtnText}>Save</Text>
          </TouchableOpacity>
        </View>
        {dateInvalid ? (
          <Text style={styles.errorText}>Use the format YYYY-MM-DD, e.g. {addDaysISO(60)}.</Text>
        ) : (
          <Text style={styles.helperText}>
            {examProfile.examDate
              ? `Saved: ${examProfile.examDate}`
              : 'Not set — no countdown is shown until you add a date.'}
          </Text>
        )}
        <View style={styles.quickRow}>
          <TouchableOpacity style={styles.quickChip} onPress={() => quickPick(30)} activeOpacity={0.8}>
            <Text style={styles.quickChipText}>+30 days</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickChip} onPress={() => quickPick(60)} activeOpacity={0.8}>
            <Text style={styles.quickChipText}>+60 days</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickChip} onPress={() => quickPick(90)} activeOpacity={0.8}>
            <Text style={styles.quickChipText}>+90 days</Text>
          </TouchableOpacity>
          {examProfile.examDate ? (
            <TouchableOpacity
              style={[styles.quickChip, styles.quickChipClear]}
              onPress={() => quickPick(null)}
              activeOpacity={0.8}
            >
              <Text style={styles.quickChipClearText}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.divider} />

        <View style={styles.stepperRow}>
          <View style={styles.stepperLabelWrap}>
            <Text style={styles.fieldLabelInline}>Daily study time</Text>
            <Text style={styles.stepperHint}>{formatMinutesLabel(examProfile.dailyMinutes)} per day</Text>
          </View>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepMinutes(-15)}
              disabled={examProfile.dailyMinutes <= 10}
              activeOpacity={0.7}
            >
              <Ionicons
                name="remove"
                size={18}
                color={examProfile.dailyMinutes <= 10 ? theme.textMuted : theme.primaryText}
              />
            </TouchableOpacity>
            <Text style={styles.stepValue}>{examProfile.dailyMinutes}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepMinutes(15)}
              disabled={examProfile.dailyMinutes >= 240}
              activeOpacity={0.7}
            >
              <Ionicons
                name="add"
                size={18}
                color={examProfile.dailyMinutes >= 240 ? theme.textMuted : theme.primaryText}
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.stepperRow}>
          <View style={styles.stepperLabelWrap}>
            <Text style={styles.fieldLabelInline}>
              {examProfile.activeExam === 'rrb_ntpc_sm' ? 'RRB CBT-1 target' : 'Tier-I target score'}
            </Text>
            <Text style={styles.stepperHint}>
              {activeTarget} / {activeTargetMax}
            </Text>
          </View>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepTarget(-5)}
              disabled={activeTarget <= 0}
              activeOpacity={0.7}
            >
              <Ionicons
                name="remove"
                size={18}
                color={activeTarget <= 0 ? theme.textMuted : theme.primaryText}
              />
            </TouchableOpacity>
            <Text style={styles.stepValue}>{activeTarget}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepTarget(5)}
              disabled={activeTarget >= activeTargetMax}
              activeOpacity={0.7}
            >
              <Ionicons
                name="add"
                size={18}
                color={activeTarget >= activeTargetMax ? theme.textMuted : theme.primaryText}
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Today's tasks */}
      <View style={styles.tasksHeader}>
        <Text style={styles.tasksTitle}>Today’s Focus</Text>
        <Text style={styles.tasksProgress}>
          {doneCount}/{focus.tasks.length} done · {formatMinutesLabel(focus.totalMinutes)}
        </Text>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${Math.round((doneCount / focus.tasks.length) * 100)}%` },
          ]}
        />
      </View>

      {focus.tasks.map(task => {
        const done = doneIds.includes(task.id);
        return (
          <View key={task.id} style={[styles.taskCard, done && styles.taskCardDone]}>
            <TouchableOpacity
              style={styles.checkBtn}
              onPress={() => toggleFocusTask(today, task.id)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              activeOpacity={0.7}
            >
              <Ionicons
                name={done ? 'checkmark-circle' : 'ellipse-outline'}
                size={26}
                color={done ? theme.success : theme.textMuted}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.taskBody}
              onPress={() => router.push(task.route as any)}
              activeOpacity={0.8}
            >
              <View style={styles.taskTitleRow}>
                <Ionicons
                  name={task.icon as IoniconName}
                  size={15}
                  color={done ? theme.success : theme.primary}
                />
                <Text style={[styles.taskTitle, done && styles.taskTitleDone]}>{task.title}</Text>
              </View>
              <Text style={styles.taskSub}>{task.subtitle}</Text>
              <View style={styles.taskMetaRow}>
                <View style={styles.taskMinutes}>
                  <Ionicons name="time-outline" size={12} color={theme.textSub} />
                  <Text style={styles.taskMinutesText}>{task.minutes} min</Text>
                </View>
                <Text style={styles.taskAction}>{task.actionLabel} →</Text>
              </View>
            </TouchableOpacity>
          </View>
        );
      })}

      {allDone ? (
        <View style={styles.doneBanner}>
          <Ionicons name="trophy" size={20} color={theme.warning} />
          <View style={styles.doneBannerText}>
            <Text style={styles.doneBannerTitle}>Today’s plan is complete</Text>
            <Text style={styles.doneBannerSub}>
              Come back tomorrow for fresh weak-area tasks.
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.tipBox}>
          <Ionicons name="bulb-outline" size={16} color={theme.textSub} />
          <Text style={styles.tipText}>
            Tasks are generated from your own practice data on this device. Tick one off when
            you finish it — checkmarks are saved locally per day.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 48 },
  countdownCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: '#0f766e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  countdownUrgent: { backgroundColor: '#b45309' },
  countdownIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: 12,
  },
  countdownText: { flex: 1 },
  countdownHeadline: { fontSize: 19, fontWeight: '800' as const, color: '#fff' },
  countdownSub: { fontSize: 12, color: 'rgba(255,255,255,0.9)', marginTop: 3, lineHeight: 17 },
  planCard: {
    backgroundColor: t.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.border,
    padding: 16,
    marginBottom: 18,
  },
  planHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, marginBottom: 12 },
  planTitle: { fontSize: 15, fontWeight: '700' as const, color: t.primaryText },
  fieldLabel: { fontSize: 12, fontWeight: '700' as const, color: t.textSub, marginBottom: 6 },
  fieldLabelInline: { fontSize: 13, fontWeight: '600' as const, color: t.text },
  dateRow: { flexDirection: 'row' as const, gap: 8 },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 15,
    color: t.text,
    backgroundColor: t.bg,
  },
  dateInputError: { borderColor: t.danger },
  saveBtn: {
    backgroundColor: t.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  saveBtnDisabled: { backgroundColor: t.textMuted },
  saveBtnText: { fontSize: 13, fontWeight: '700' as const, color: '#fff' },
  helperText: { fontSize: 11, color: t.textSub, marginTop: 5 },
  errorText: { fontSize: 11, color: t.danger, marginTop: 5 },
  quickRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 6, marginTop: 10 },
  quickChip: {
    backgroundColor: t.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: t.primaryBorder,
  },
  quickChipText: { fontSize: 11, fontWeight: '600' as const, color: t.primaryText },
  quickChipClear: { backgroundColor: t.dangerSoft, borderColor: t.dangerBorder },
  quickChipClearText: { fontSize: 11, fontWeight: '600' as const, color: t.danger },
  divider: { height: 1, backgroundColor: t.borderSubtle, marginVertical: 14 },
  stepperRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 10,
  },
  stepperLabelWrap: { flex: 1, marginRight: 8 },
  stepperHint: { fontSize: 11, color: t.textSub, marginTop: 2 },
  stepper: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: t.primarySoft,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: t.primaryBorder,
  },
  stepBtn: { paddingHorizontal: 11, paddingVertical: 8 },
  stepValue: {
    minWidth: 44,
    textAlign: 'center' as const,
    fontSize: 15,
    fontWeight: '800' as const,
    color: t.primaryText,
  },
  tasksHeader: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 8,
  },
  tasksTitle: { fontSize: 17, fontWeight: '700' as const, color: t.text },
  tasksProgress: { fontSize: 12, color: t.textSub, fontWeight: '600' as const },
  progressTrack: {
    height: 6,
    backgroundColor: t.border,
    borderRadius: 3,
    overflow: 'hidden' as const,
    marginBottom: 12,
  },
  progressFill: { height: '100%' as const, backgroundColor: t.success, borderRadius: 3 },
  taskCard: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 12,
    marginBottom: 10,
  },
  taskCardDone: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  checkBtn: { marginRight: 10, marginTop: 1 },
  taskBody: { flex: 1 },
  taskTitleRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  taskTitle: { flex: 1, fontSize: 14, fontWeight: '700' as const, color: t.text, lineHeight: 19 },
  taskTitleDone: { color: t.textSub, textDecorationLine: 'line-through' as const },
  taskSub: { fontSize: 12, color: t.textSub, lineHeight: 17, marginTop: 3 },
  taskMetaRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginTop: 8,
  },
  taskMinutes: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: t.elevated,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  taskMinutesText: { fontSize: 11, fontWeight: '600' as const, color: t.textSub },
  taskAction: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  doneBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    backgroundColor: t.warningSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.warningBorder,
    padding: 14,
    marginTop: 4,
  },
  doneBannerText: { flex: 1 },
  doneBannerTitle: { fontSize: 14, fontWeight: '700' as const, color: t.warning },
  doneBannerSub: { fontSize: 12, color: t.textSub, marginTop: 2, lineHeight: 17 },
  tipBox: { flexDirection: 'row' as const, gap: 8, marginTop: 6, paddingHorizontal: 4 },
  tipText: { flex: 1, fontSize: 11, color: t.textSub, lineHeight: 17 },
});
