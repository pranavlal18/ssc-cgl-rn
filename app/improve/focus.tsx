import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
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

  const stepTarget = (delta: number) => {
    setExamProfile({
      targetScore: Math.max(0, Math.min(200, examProfile.targetScore + delta)),
    });
  };

  let countdownHeadline = 'Set your exam date';
  let countdownSub = 'Add your Tier-I exam date to get a countdown and a day plan.';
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
          <Ionicons name="options-outline" size={18} color="#1e3a8a" />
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
            placeholderTextColor="#9ca3af"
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
                color={examProfile.dailyMinutes <= 10 ? '#9ca3af' : '#1d4ed8'}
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
                color={examProfile.dailyMinutes >= 240 ? '#9ca3af' : '#1d4ed8'}
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.stepperRow}>
          <View style={styles.stepperLabelWrap}>
            <Text style={styles.fieldLabelInline}>Tier-I target score</Text>
            <Text style={styles.stepperHint}>{examProfile.targetScore} / 200</Text>
          </View>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepTarget(-5)}
              disabled={examProfile.targetScore <= 0}
              activeOpacity={0.7}
            >
              <Ionicons
                name="remove"
                size={18}
                color={examProfile.targetScore <= 0 ? '#9ca3af' : '#1d4ed8'}
              />
            </TouchableOpacity>
            <Text style={styles.stepValue}>{examProfile.targetScore}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepTarget(5)}
              disabled={examProfile.targetScore >= 200}
              activeOpacity={0.7}
            >
              <Ionicons
                name="add"
                size={18}
                color={examProfile.targetScore >= 200 ? '#9ca3af' : '#1d4ed8'}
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
                color={done ? '#059669' : '#9ca3af'}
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
                  color={done ? '#059669' : '#2563eb'}
                />
                <Text style={[styles.taskTitle, done && styles.taskTitleDone]}>{task.title}</Text>
              </View>
              <Text style={styles.taskSub}>{task.subtitle}</Text>
              <View style={styles.taskMetaRow}>
                <View style={styles.taskMinutes}>
                  <Ionicons name="time-outline" size={12} color="#6b7280" />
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
          <Ionicons name="trophy" size={20} color="#b45309" />
          <View style={styles.doneBannerText}>
            <Text style={styles.doneBannerTitle}>Today’s plan is complete</Text>
            <Text style={styles.doneBannerSub}>
              Come back tomorrow for fresh weak-area tasks.
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.tipBox}>
          <Ionicons name="bulb-outline" size={16} color="#6b7280" />
          <Text style={styles.tipText}>
            Tasks are generated from your own practice data on this device. Tick one off when
            you finish it — checkmarks are saved locally per day.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 48 },
  countdownCard: {
    flexDirection: 'row',
    alignItems: 'center',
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
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  countdownText: { flex: 1 },
  countdownHeadline: { fontSize: 19, fontWeight: '800', color: '#fff' },
  countdownSub: { fontSize: 12, color: 'rgba(255,255,255,0.9)', marginTop: 3, lineHeight: 17 },
  planCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 16,
    marginBottom: 18,
  },
  planHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  planTitle: { fontSize: 15, fontWeight: '700', color: '#1e3a8a' },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#374151', marginBottom: 6 },
  fieldLabelInline: { fontSize: 13, fontWeight: '600', color: '#374151' },
  dateRow: { flexDirection: 'row', gap: 8 },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#f9fafb',
  },
  dateInputError: { borderColor: '#dc2626' },
  saveBtn: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: { backgroundColor: '#9ca3af' },
  saveBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  helperText: { fontSize: 11, color: '#6b7280', marginTop: 5 },
  errorText: { fontSize: 11, color: '#dc2626', marginTop: 5 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  quickChip: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  quickChipText: { fontSize: 11, fontWeight: '600', color: '#1d4ed8' },
  quickChipClear: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  quickChipClearText: { fontSize: 11, fontWeight: '600', color: '#b91c1c' },
  divider: { height: 1, backgroundColor: '#f3f4f6', marginVertical: 14 },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  stepperLabelWrap: { flex: 1, marginRight: 8 },
  stepperHint: { fontSize: 11, color: '#6b7280', marginTop: 2 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  stepBtn: { paddingHorizontal: 11, paddingVertical: 8 },
  stepValue: {
    minWidth: 44,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: '#1e3a8a',
  },
  tasksHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  tasksTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  tasksProgress: { fontSize: 12, color: '#6b7280', fontWeight: '600' },
  progressTrack: {
    height: 6,
    backgroundColor: '#e5e7eb',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: { height: '100%', backgroundColor: '#059669', borderRadius: 3 },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 12,
    marginBottom: 10,
  },
  taskCardDone: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  checkBtn: { marginRight: 10, marginTop: 1 },
  taskBody: { flex: 1 },
  taskTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  taskTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#111827', lineHeight: 19 },
  taskTitleDone: { color: '#4b5563', textDecorationLine: 'line-through' },
  taskSub: { fontSize: 12, color: '#6b7280', lineHeight: 17, marginTop: 3 },
  taskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  taskMinutes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  taskMinutesText: { fontSize: 11, fontWeight: '600', color: '#4b5563' },
  taskAction: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  doneBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fffbeb',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#fde68a',
    padding: 14,
    marginTop: 4,
  },
  doneBannerText: { flex: 1 },
  doneBannerTitle: { fontSize: 14, fontWeight: '700', color: '#92400e' },
  doneBannerSub: { fontSize: 12, color: '#b45309', marginTop: 2, lineHeight: 17 },
  tipBox: { flexDirection: 'row', gap: 8, marginTop: 6, paddingHorizontal: 4 },
  tipText: { flex: 1, fontSize: 11, color: '#6b7280', lineHeight: 17 },
});
