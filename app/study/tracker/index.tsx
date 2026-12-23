import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { DATA } from '../../../lib/data';
import { isValidISODate, rankWeakChapters } from '../../../lib/stats';
import { daysUntil, formatMinutesLabel } from '../../../lib/strategy';
import {
  completedTodayKeys,
  getDueItems,
  getStudyCatalog,
  getStudyCoverage,
  getStudyStatus,
  getTodayPlan,
  loggedToday,
  type TodayPlanResult,
} from '../../../lib/study';
import { DAILY_MINUTES_MAX, DAILY_MINUTES_MIN } from '../../../lib/limits';
import { formatDateISO, getTodayISO } from '../../../lib/utils';
import { StudyChapterPicker } from '../../../components/StudyChapterPicker';
import { useAppStore } from '../../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';

const DUE_PREVIEW = 5;
const MINUTES_PRESETS = [15, 30, 45, 60, 90, 120, 240, 480, 720];

function pct(n: number, total: number): `${number}%` {
  const v = total > 0 ? Math.max(0, Math.min(100, Math.round((n / total) * 100))) : 0;
  return `${v}%`;
}

function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function StudyTrackerScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const examProfile = useAppStore(s => s.examProfile);
  const studyRecords = useAppStore(s => s.studyRecords);
  const studyLog = useAppStore(s => s.studyLog);
  const studyPicks = useAppStore(s => s.studyPicks);
  const chapterStats = useAppStore(s => s.chapterStats);
  const mistakes = useAppStore(s => s.mistakes);
  const markStudyStudied = useAppStore(s => s.markStudyStudied);
  const markStudyRevised = useAppStore(s => s.markStudyRevised);
  const undoStudyToday = useAppStore(s => s.undoStudyToday);
  const resetStudyItem = useAppStore(s => s.resetStudyItem);
  const removeStudyPick = useAppStore(s => s.removeStudyPick);
  const setExamProfile = useAppStore(s => s.setExamProfile);
  const studyDailyTarget = useAppStore(s => s.studyDailyTarget);
  const setStudyDailyTarget = useAppStore(s => s.setStudyDailyTarget);

  const [tick, setTick] = useState(0);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showAllDue, setShowAllDue] = useState(false);
  const [browseSubject, setBrowseSubject] = useState<string>('all');
  const [browseQuery, setBrowseQuery] = useState('');
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [dateText, setDateText] = useState(examProfile.examDate ?? '');

  // Refresh date-sensitive data on every focus (midnight rollover, returning from a chapter).
  useFocusEffect(
    useCallback(() => {
      setTick(t => t + 1);
    }, [])
  );

  const today = getTodayISO();

  const catalog = useMemo(
    () =>
      getStudyCatalog(
        { bankTopics: DATA.bank.topics, aptSubjects: DATA.aptitude.subjects },
        activeExam
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tick rebuilds after content hydration
    [activeExam, tick]
  );

  const coverage = useMemo(
    () => getStudyCoverage(catalog, studyRecords),
    [catalog, studyRecords]
  );

  const dueItems = useMemo(
    () => getDueItems(catalog, studyRecords, today),
    [catalog, studyRecords, today]
  );

  const weakChapters = useMemo(() => {
    const ranked = rankWeakChapters({ chapterStats, mistakes }, 10);
    return activeExam === 'rrb_ntpc_sm'
      ? ranked.filter(c => c.topicId !== 'english')
      : ranked;
  }, [chapterStats, mistakes, activeExam]);

  const todayLogEntries = useMemo(() => {
    const day = studyLog[today] ?? [];
    return [...day].reverse().map(entry => {
      const ch = catalog.byKey[entry.key];
      return {
        key: entry.key,
        isRevise: entry.kind === 'revise',
        name: ch
          ? `${ch.groupName} › ${ch.chapterName}`
          : entry.key.startsWith('english|')
            ? 'English chapter'
            : entry.key,
        subjectLabel: ch ? ch.subjectLabel : 'Chapter',
        subjectColor: ch ? ch.subjectColor : theme.textMuted,
      };
    });
  }, [studyLog, today, catalog, theme.textMuted]);

  // Composed plan snapshot: picks first, then recommendations. Stable while
  // marking (the log is not in the key); rebuilt on budget/target/picks/day changes.
  const picks = studyPicks[today] ?? [];
  const hasCatalog = catalog.chapters.length > 0;
  const snapshotKey = `${today}|${activeExam}|${examProfile.dailyMinutes}|${hasCatalog}|${refreshNonce}|${studyDailyTarget}|${picks.join(',')}`;
  const buildSnapshot = (): { key: string; plan: TodayPlanResult } => ({
    key: snapshotKey,
    plan: getTodayPlan(
      {
        todayISO: today,
        records: studyRecords,
        log: studyLog,
        catalog,
        weakChapters,
        roll: refreshNonce,
      },
      examProfile.dailyMinutes,
      studyDailyTarget,
      picks
    ),
  });
  const [snapshot, setSnapshot] = useState(buildSnapshot);
  if (snapshot.key !== snapshotKey) setSnapshot(buildSnapshot());
  const planResult = snapshot.plan;
  const doneTodayLive = completedTodayKeys(studyLog, today).size;
  const doneInPlan = planResult.items.filter(i => loggedToday(studyLog, today, i.key)).length;
  const remainingInPlan = Math.max(0, planResult.items.length - doneInPlan);
  const progressDenominator = Math.max(
    planResult.targetChapters,
    planResult.items.length,
    doneTodayLive
  );

  const browseGroups = useMemo(() => {
    const groups = catalog.subjects
      .flatMap(subject =>
        subject.groups.map(group => {
          const ordered = [...group.chapters].sort((a, b) => b.importance - a.importance);
          return {
            key: `${subject.id}|${group.name}`,
            name: group.name,
            subjectId: subject.id,
            importance: group.importance,
            chapters: ordered,
          };
        })
      )
      .sort((a, b) => b.importance - a.importance);
    const q = browseQuery.trim().toLowerCase();
    return groups.filter(group => {
      if (browseSubject !== 'all' && group.subjectId !== browseSubject) return false;
      if (!q) return true;
      return (
        group.name.toLowerCase().includes(q) ||
        group.chapters.some(ch => ch.chapterName.toLowerCase().includes(q))
      );
    });
  }, [catalog, browseSubject, browseQuery]);

  const daysLeft = daysUntil(examProfile.examDate, today);
  let countdownHeadline = 'Set your exam date';
  let countdownSub = `Add your ${activeExam === 'rrb_ntpc_sm' ? 'RRB NTPC' : 'target'} exam date to get a countdown and a day plan.`;
  let countdownUrgent = false;
  if (daysLeft !== null) {
    if (daysLeft < 0) {
      countdownHeadline = 'Exam date has passed';
      countdownSub = 'Update your exam date in the plan below.';
      countdownUrgent = true;
    } else if (daysLeft === 0) {
      countdownHeadline = 'Exam day is today';
      countdownSub = 'Stay calm, revise your mistakes and shortcuts.';
      countdownUrgent = true;
    } else {
      countdownHeadline = `${daysLeft} day${daysLeft === 1 ? '' : 's'} to go`;
      countdownSub = `Exam on ${examProfile.examDate} · study ${formatMinutesLabel(examProfile.dailyMinutes)} a day`;
      countdownUrgent = daysLeft <= 14;
    }
  }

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
      dailyMinutes: Math.max(
        DAILY_MINUTES_MIN,
        Math.min(DAILY_MINUTES_MAX, examProfile.dailyMinutes + delta)
      ),
    });
  };

  const activeTarget =
    activeExam === 'rrb_ntpc_sm' ? examProfile.rrbCbt1Target : examProfile.sscTarget;
  const activeTargetMax = activeExam === 'rrb_ntpc_sm' ? 100 : 200;

  const stepTarget = (delta: number) => {
    const next = Math.max(0, Math.min(activeTargetMax, activeTarget + delta));
    if (activeExam === 'rrb_ntpc_sm') {
      setExamProfile({ rrbCbt1Target: next });
    } else {
      setExamProfile({ sscTarget: next });
    }
  };

  const confirmReset = useCallback(
    (key: string) => {
      Alert.alert(
        'Remove this mark?',
        "This removes the chapter's study record and today's log entry for it.",
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Remove', style: 'destructive', onPress: () => resetStudyItem(key) },
        ]
      );
    },
    [resetStudyItem]
  );

  if (catalog.chapters.length === 0) {
    return (
      <View style={styles.shell}>
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="book-outline" size={30} color={theme.indigo} />
          </View>
          <Text style={styles.emptyTitle}>Study catalogue is still loading</Text>
          <Text style={styles.emptyText}>
            Open the tracker again once the content database is ready.
          </Text>
        </View>
      </View>
    );
  }

  const renderMarkButton = (key: string, action: 'study' | 'revise') => {
    const done = loggedToday(studyLog, today, key);
    if (done) {
      return (
        <TouchableOpacity
          style={styles.doneBtn}
          onPress={() => undoStudyToday(key, today)}
          accessibilityLabel="Done today, tap to undo"
          activeOpacity={0.8}
        >
          <Text style={styles.doneBtnText}>Done today ✓</Text>
        </TouchableOpacity>
      );
    }
    return (
      <TouchableOpacity
        style={action === 'study' ? styles.studyBtn : styles.reviseBtn}
        onPress={() => (action === 'study' ? markStudyStudied(key) : markStudyRevised(key))}
        activeOpacity={0.8}
      >
        <Text style={action === 'study' ? styles.studyBtnText : styles.reviseBtnText}>
          {action === 'study' ? 'Studied' : 'Revise'}
        </Text>
      </TouchableOpacity>
    );
  };

  const visibleDue = showAllDue ? dueItems : dueItems.slice(0, DUE_PREVIEW);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Countdown */}
      <View style={[styles.countdownCard, countdownUrgent && styles.countdownUrgent]}>
        <View style={styles.countdownIcon}>
          <Ionicons name="calendar-number-outline" size={24} color="#fff" />
        </View>
        <View style={styles.countdownText}>
          <Text style={styles.countdownHeadline}>{countdownHeadline}</Text>
          <Text style={styles.countdownSub}>{countdownSub}</Text>
        </View>
      </View>

      {/* Coverage */}
      <View style={styles.coverageCard}>
        <Text style={styles.coverageTitle}>Your coverage</Text>
        <View style={styles.coverageRow}>
          <Text style={styles.coverageLabel}>Overall</Text>
          <Text style={styles.coverageValue}>
            {coverage.overall.studied}/{coverage.overall.total}
            {coverage.overall.revised > 0 ? ` · ${coverage.overall.revised} revised` : ''}
          </Text>
        </View>
        <View style={styles.track}>
          <View
            style={[
              styles.fillStudied,
              {
                width: pct(coverage.overall.studied, coverage.overall.total),
                backgroundColor: theme.primary + '55',
              },
            ]}
          />
          <View
            style={[
              styles.fillRevised,
              {
                width: pct(coverage.overall.revised, coverage.overall.total),
                backgroundColor: theme.primary,
              },
            ]}
          />
        </View>
        {coverage.byPriority.map(p => {
          const color =
            p.importance === 3 ? theme.warning : p.importance === 2 ? theme.primary : theme.textMuted;
          const label = p.importance === 3 ? '★ High' : p.importance === 2 ? 'Medium' : 'Normal';
          return (
            <View key={p.importance}>
              <View style={styles.coverageRow}>
                <Text style={styles.coverageLabel}>{label}</Text>
                <Text style={styles.coverageValue}>
                  {p.studied}/{p.total}
                  {p.revised > 0 ? ` · ${p.revised} revised` : ''}
                </Text>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fillStudied,
                    { width: pct(p.studied, p.total), backgroundColor: color + '55' },
                  ]}
                />
                <View
                  style={[
                    styles.fillRevised,
                    { width: pct(p.revised, p.total), backgroundColor: color },
                  ]}
                />
              </View>
            </View>
          );
        })}
        <View style={styles.subjectWrap}>
          {coverage.bySubject.map(s => (
            <View key={s.subjectId} style={styles.subjectItem}>
              <View style={[styles.dot, { backgroundColor: s.color }]} />
              <Text style={styles.subjectText}>
                {s.label} {s.studied}/{s.total}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Today's plan */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleWrap}>
          <Text style={styles.sectionTitle}>Today&apos;s plan</Text>
          <Text style={styles.sectionSub}>
            Target {planResult.targetChapters} chapters ·{' '}
            {formatMinutesLabel(examProfile.dailyMinutes)} available
          </Text>
        </View>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => setRefreshNonce(n => n + 1)}
          accessibilityLabel="Refresh plan"
          activeOpacity={0.8}
        >
          <Ionicons name="refresh" size={15} color={theme.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.pickBtn}
          onPress={() => setPickerOpen(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={15} color={theme.primary} />
          <Text style={styles.pickBtnText}>Pick</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.targetRow}>
        {[3, 5, 8].map(v => (
          <TouchableOpacity
            key={v}
            style={[styles.targetChip, studyDailyTarget === v && styles.targetChipActive]}
            onPress={() => setStudyDailyTarget(v)}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.targetChipText,
                studyDailyTarget === v && styles.targetChipTextActive,
              ]}
            >
              {v} chapters
            </Text>
          </TouchableOpacity>
        ))}
        <View
          style={[
            styles.targetChip,
            ![3, 5, 8].includes(studyDailyTarget) && styles.targetChipActive,
          ]}
        >
          <Text
            style={[
              styles.targetChipText,
              ![3, 5, 8].includes(studyDailyTarget) && styles.targetChipTextActive,
            ]}
          >
            Custom
          </Text>
        </View>
      </View>

      <View style={styles.customRow}>
        <Text style={styles.customLabel}>Chapters per day (1–12)</Text>
        <View style={styles.stepper}>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => setStudyDailyTarget(studyDailyTarget - 1)}
            disabled={studyDailyTarget <= 1}
            activeOpacity={0.7}
          >
            <Ionicons
              name="remove"
              size={16}
              color={studyDailyTarget <= 1 ? theme.textMuted : theme.primaryText}
            />
          </TouchableOpacity>
          <Text style={styles.stepValue}>{studyDailyTarget}</Text>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => setStudyDailyTarget(studyDailyTarget + 1)}
            disabled={studyDailyTarget >= 12}
            activeOpacity={0.7}
          >
            <Ionicons
              name="add"
              size={16}
              color={studyDailyTarget >= 12 ? theme.textMuted : theme.primaryText}
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.presetRow}>
        {MINUTES_PRESETS.map(v => (
          <TouchableOpacity
            key={v}
            style={[styles.presetChip, examProfile.dailyMinutes === v && styles.presetChipActive]}
            onPress={() => setExamProfile({ dailyMinutes: v })}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.presetChipText,
                examProfile.dailyMinutes === v && styles.presetChipTextActive,
              ]}
            >
              {formatMinutesLabel(v)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.progressSection}>
        <Text style={styles.planProgress}>
          {doneTodayLive}/{progressDenominator} chapters completed · {remainingInPlan} remaining
        </Text>
        <Text style={styles.planSummary}>
          {planResult.pickedCount} your picks · {planResult.recommendedCount} recommended ·{' '}
          {planResult.items.length} planned · {formatMinutesLabel(planResult.plannedMinutes)}
        </Text>
        <View style={styles.track}>
          <View
            style={[styles.progressFill, { width: pct(doneTodayLive, progressDenominator) }]}
          />
        </View>
      </View>

      {planResult.overBudget && (
        <View style={styles.warnCard}>
          <Ionicons name="alert-circle" size={16} color={theme.warning} />
          <Text style={styles.warnText}>
            Your picks ({formatMinutesLabel(planResult.plannedMinutes)}) exceed today&apos;s{' '}
            {formatMinutesLabel(examProfile.dailyMinutes)} budget. Increase time or remove a pick.
          </Text>
        </View>
      )}

      {planResult.pickedCount > planResult.targetChapters && (
        <Text style={styles.mutedNote}>
          Above target: {planResult.pickedCount} picks kept (target {planResult.targetChapters}).
          No automatic chapters were added.
        </Text>
      )}

      {planResult.items.map(item => {
        const isDone = loggedToday(studyLog, today, item.key);
        const hasRecord = Boolean(studyRecords[item.key]);
        return (
          <View key={item.key} style={[styles.planCard, isDone && styles.planCardDone]}>
            <View style={styles.planTop}>
              <View style={[styles.subjectChip, { backgroundColor: item.subjectColor + '22' }]}>
                <Text style={[styles.subjectChipText, { color: item.subjectColor }]}>
                  {item.subjectLabel}
                </Text>
              </View>
              {item.importance === 3 && (
                <View style={styles.highChip}>
                  <Ionicons name="star" size={9} color={theme.warning} />
                  <Text style={styles.highChipText}>High</Text>
                </View>
              )}
              <View style={{ flex: 1 }} />
              <Text style={styles.planMinutes}>{item.estMinutes} min</Text>
              {isDone ? (
                <TouchableOpacity
                  style={styles.doneBtn}
                  onPress={() => undoStudyToday(item.key, today)}
                  accessibilityLabel="Done today, tap to undo"
                  activeOpacity={0.8}
                >
                  <Text style={styles.doneBtnText}>Done today ✓</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={hasRecord ? styles.reviseBtn : styles.studyBtn}
                  onPress={() =>
                    hasRecord ? markStudyRevised(item.key) : markStudyStudied(item.key)
                  }
                  activeOpacity={0.8}
                >
                  <Text style={hasRecord ? styles.reviseBtnText : styles.studyBtnText}>
                    {hasRecord ? 'Revise' : 'Studied'}
                  </Text>
                </TouchableOpacity>
              )}
              {item.source === 'picked' && (
                <TouchableOpacity
                  onPress={() => removeStudyPick(item.key)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Remove from plan"
                >
                  <Ionicons name="close" size={16} color={theme.textMuted} />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              style={styles.planBody}
              onPress={() => router.push(item.route as any)}
              activeOpacity={0.85}
            >
              <Text style={styles.planName}>
                {item.groupName} › {item.chapterName}
              </Text>
              <Text style={styles.planReason}>
                {item.label} · {item.reasonLabel}
              </Text>
              <Text style={styles.planStatus}>{item.status}</Text>
            </TouchableOpacity>
          </View>
        );
      })}

      {planResult.deferredDueCount > 0 && (
        <Text style={styles.deferredNote}>
          {planResult.deferredDueCount} more due revision
          {planResult.deferredDueCount === 1 ? '' : 's'} waiting — tap Refresh or raise daily time.
        </Text>
      )}

      {planResult.items.length === 0 && (
        <View style={styles.emptyPlan}>
          <Text style={styles.emptyPlanText}>All caught up for today.</Text>
          <TouchableOpacity onPress={() => setPickerOpen(true)} activeOpacity={0.8}>
            <Text style={styles.linkText}>Pick a chapter →</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Weak from quizzes */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Weak from quizzes</Text>
        <TouchableOpacity
          onPress={() => router.push('/improve/weak-areas' as any)}
          activeOpacity={0.8}
        >
          <Text style={styles.linkText}>See all →</Text>
        </TouchableOpacity>
      </View>
      {weakChapters.length === 0 ? (
        <Text style={styles.mutedNote}>Practise a few questions to see weak areas here.</Text>
      ) : (
        weakChapters.slice(0, 3).map(wc => (
          <View key={wc.key} style={styles.weakRow}>
            <View style={styles.weakMain}>
              <Text style={styles.weakName} numberOfLines={1}>
                {wc.chapterName}
              </Text>
              <Text style={styles.weakMeta}>
                {wc.accuracy !== null
                  ? `${wc.accuracy}% accuracy`
                  : `${wc.mistakeCount} mistake${wc.mistakeCount === 1 ? '' : 's'} saved`}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.practiceBtn}
              onPress={() => router.push(wc.route as any)}
              activeOpacity={0.8}
            >
              <Text style={styles.practiceBtnText}>Practice</Text>
            </TouchableOpacity>
          </View>
        ))
      )}

      {/* Due for revision */}
      {dueItems.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Due for revision ({dueItems.length})</Text>
            {dueItems.length > DUE_PREVIEW && (
              <TouchableOpacity onPress={() => setShowAllDue(v => !v)} activeOpacity={0.8}>
                <Text style={styles.linkText}>{showAllDue ? 'Show fewer' : 'Show all'}</Text>
              </TouchableOpacity>
            )}
          </View>
          {visibleDue.map(d => {
            const status = getStudyStatus(d.record, today);
            return (
              <TouchableOpacity
                key={d.key}
                style={styles.rowCard}
                onPress={() => router.push(d.route as any)}
                onLongPress={() => confirmReset(d.key)}
                activeOpacity={0.85}
                delayLongPress={400}
              >
                <View style={styles.rowTop}>
                  <View style={[styles.subjectChip, { backgroundColor: d.subjectColor + '22' }]}>
                    <Text style={[styles.subjectChipText, { color: d.subjectColor }]}>
                      {d.subjectLabel}
                    </Text>
                  </View>
                  {d.importance === 3 && (
                    <View style={styles.highChip}>
                      <Ionicons name="star" size={10} color={theme.warning} />
                      <Text style={styles.highChipText}>High</Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }} />
                  {renderMarkButton(d.key, 'revise')}
                </View>
                <Text style={styles.rowName}>
                  {d.groupName} › {d.chapterName}
                </Text>
                <Text style={[styles.rowMeta, status.dueText ? { color: theme.danger } : null]}>
                  {status.dueText || status.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </>
      )}

      {/* Today */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Today · {formatDateISO(today)}</Text>
      </View>
      {todayLogEntries.length === 0 ? (
        <Text style={styles.mutedNote}>Nothing logged today yet.</Text>
      ) : (
        todayLogEntries.map((entry, i) => (
          <View key={`${entry.key}-${i}`} style={styles.logRow}>
            <View style={[styles.kindChip, entry.isRevise ? styles.kindRevise : styles.kindStudy]}>
              <Text style={styles.kindChipText}>{entry.isRevise ? 'Revised' : 'Studied'}</Text>
            </View>
            <View style={[styles.subjectChip, { backgroundColor: entry.subjectColor + '22' }]}>
              <Text style={[styles.subjectChipText, { color: entry.subjectColor }]}>
                {entry.subjectLabel}
              </Text>
            </View>
            <Text style={styles.logName} numberOfLines={1}>
              {entry.name}
            </Text>
          </View>
        ))
      )}

      {/* Browse */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Browse</Text>
      </View>
      <View style={styles.chipRow}>
        <TouchableOpacity
          style={[styles.filterChip, browseSubject === 'all' && styles.filterChipActive]}
          onPress={() => setBrowseSubject('all')}
          activeOpacity={0.8}
        >
          <Text
            style={[styles.filterChipText, browseSubject === 'all' && styles.filterChipTextActive]}
          >
            All
          </Text>
        </TouchableOpacity>
        {catalog.subjects.map(subject => {
          const active = browseSubject === subject.id;
          return (
            <TouchableOpacity
              key={subject.id}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setBrowseSubject(subject.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {subject.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <TextInput
        style={styles.searchInput}
        placeholder="Filter chapters…"
        placeholderTextColor={theme.textMuted}
        value={browseQuery}
        onChangeText={setBrowseQuery}
        autoCorrect={false}
      />

      {browseGroups.map(group => {
        const isExpanded = expandedGroup === group.key;
        const studiedCount = group.chapters.filter(ch => studyRecords[ch.key]).length;
        return (
          <View key={group.key} style={styles.groupCard}>
            <TouchableOpacity
              style={styles.groupHeader}
              onPress={() => setExpandedGroup(isExpanded ? null : group.key)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isExpanded ? 'chevron-down' : 'chevron-forward'}
                size={16}
                color={theme.textSub}
              />
              <Text style={styles.groupName}>{group.name}</Text>
              <Text style={styles.groupMeta}>
                {studiedCount}/{group.chapters.length} studied
              </Text>
            </TouchableOpacity>
            {isExpanded &&
              group.chapters.map(ch => {
                const status = getStudyStatus(studyRecords[ch.key], today);
                return (
                  <TouchableOpacity
                    key={ch.key}
                    style={styles.chapterRow}
                    onPress={() => router.push(ch.route as any)}
                    onLongPress={() => confirmReset(ch.key)}
                    activeOpacity={0.85}
                    delayLongPress={400}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={styles.chapterNameRow}>
                        <Text style={styles.chapterName}>{ch.chapterName}</Text>
                        {ch.importance === 3 && (
                          <View style={styles.highChip}>
                            <Ionicons name="star" size={9} color={theme.warning} />
                            <Text style={styles.highChipText}>High</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.chapterStatus}>{status.label}</Text>
                    </View>
                    {renderMarkButton(ch.key, studyRecords[ch.key] ? 'revise' : 'study')}
                  </TouchableOpacity>
                );
              })}
          </View>
        );
      })}
      {browseGroups.length === 0 && (
        <Text style={styles.mutedNote}>No chapters match this filter.</Text>
      )}

      {/* Exam plan */}
      <View style={styles.examPlanCard}>
        <View style={styles.planHeader}>
          <Ionicons name="options-outline" size={18} color={theme.primaryText} />
          <Text style={styles.examPlanTitle}>Your exam plan</Text>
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
              ? `Saved: ${examProfile.examDate}${daysLeft !== null && daysLeft < 0 ? ' (date has passed - update it above)' : ''}`
              : 'Not set - no countdown is shown until you add a date.'}
          </Text>
        )}
        <View style={styles.quickRow}>
          {[30, 60, 90].map(days => (
            <TouchableOpacity
              key={days}
              style={styles.quickChip}
              onPress={() => quickPick(days)}
              activeOpacity={0.8}
            >
              <Text style={styles.quickChipText}>+{days} days</Text>
            </TouchableOpacity>
          ))}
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
            <Text style={styles.stepperHint}>
              {formatMinutesLabel(examProfile.dailyMinutes)} per day
            </Text>
          </View>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepMinutes(-15)}
              disabled={examProfile.dailyMinutes <= DAILY_MINUTES_MIN}
              activeOpacity={0.7}
            >
              <Ionicons
                name="remove"
                size={18}
                color={
                  examProfile.dailyMinutes <= DAILY_MINUTES_MIN
                    ? theme.textMuted
                    : theme.primaryText
                }
              />
            </TouchableOpacity>
            <Text style={styles.stepValue}>{examProfile.dailyMinutes}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => stepMinutes(15)}
              disabled={examProfile.dailyMinutes >= DAILY_MINUTES_MAX}
              activeOpacity={0.7}
            >
              <Ionicons
                name="add"
                size={18}
                color={
                  examProfile.dailyMinutes >= DAILY_MINUTES_MAX
                    ? theme.textMuted
                    : theme.primaryText
                }
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.stepperRow}>
          <View style={styles.stepperLabelWrap}>
            <Text style={styles.fieldLabelInline}>
              {activeExam === 'rrb_ntpc_sm' ? 'RRB CBT-1 target' : 'Tier-I target score'}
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

      <StudyChapterPicker
        visible={pickerOpen}
        today={today}
        onClose={() => setPickerOpen(false)}
      />

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

/** Shared spacing scale: xs 4 · sm 8 · md 12 · lg 16 · xl 20 · xxl 24. */
const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  shell: { flex: 1, backgroundColor: t.bg, padding: 16, justifyContent: 'center' as const },
  emptyCard: {
    backgroundColor: t.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.border,
    padding: 24,
    alignItems: 'center' as const,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: t.indigoSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text },
  emptyText: {
    fontSize: 13,
    color: t.textSub,
    textAlign: 'center' as const,
    marginTop: 6,
    lineHeight: 19,
  },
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
  coverageCard: {
    backgroundColor: t.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.border,
    padding: 14,
    marginBottom: 16,
  },
  coverageTitle: { fontSize: 14, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  coverageRow: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    justifyContent: 'space-between' as const,
    marginTop: 4,
  },
  coverageLabel: { fontSize: 13, fontWeight: '600' as const, color: t.textSub },
  coverageValue: { fontSize: 12, color: t.textSub },
  track: {
    height: 6,
    backgroundColor: t.elevated,
    borderRadius: 3,
    overflow: 'hidden' as const,
    marginTop: 4,
  },
  fillStudied: { height: '100%' as const },
  fillRevised: { position: 'absolute' as const, left: 0, top: 0, bottom: 0 },
  subjectWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
    marginTop: 12,
  },
  subjectItem: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  subjectText: { fontSize: 11, color: t.textSub, fontWeight: '600' as const },
  sectionHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginBottom: SPACE.sm,
    marginTop: SPACE.lg,
  },
  sectionTitleWrap: { flex: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text },
  sectionSub: { fontSize: 11, color: t.textSub, marginTop: 1 },
  iconBtn: {
    backgroundColor: t.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: t.primaryBorder,
  },
  pickBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 3,
    backgroundColor: t.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: t.primaryBorder,
  },
  pickBtnText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  presetRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
    marginBottom: SPACE.md,
  },
  presetChip: {
    backgroundColor: t.elevated,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: t.border,
  },
  presetChipActive: { backgroundColor: t.primarySoft, borderColor: t.primary },
  presetChipText: { fontSize: 11, fontWeight: '600' as const, color: t.textSub },
  presetChipTextActive: { color: t.primary },
  planProgress: { fontSize: 12, fontWeight: '600' as const, color: t.textSub, marginBottom: SPACE.sm },
  targetRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
    marginBottom: 8,
  },
  targetChip: {
    backgroundColor: t.elevated,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: t.border,
  },
  targetChipActive: { backgroundColor: t.indigoSoft, borderColor: t.indigo },
  targetChipText: { fontSize: 11, fontWeight: '600' as const, color: t.textSub },
  targetChipTextActive: { color: t.indigo },
  customRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 8,
  },
  customLabel: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  planSummary: { fontSize: 11, color: t.textSub, marginBottom: SPACE.sm },
  progressSection: { marginTop: SPACE.sm, marginBottom: SPACE.xl },
  progressFill: { height: '100%' as const, backgroundColor: t.success, borderRadius: 3 },
  warnCard: {
    flexDirection: 'row' as const,
    gap: 6,
    alignItems: 'center' as const,
    backgroundColor: t.warningSoft,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: t.warningBorder,
    padding: 10,
    marginBottom: SPACE.md,
  },
  warnText: { flex: 1, fontSize: 11, color: t.warning, lineHeight: 16 },
  planStatus: { fontSize: 11, color: t.textMuted, marginTop: 1 },
  planCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 12,
    marginBottom: SPACE.lg,
  },
  planCardDone: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  planTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  planBody: { marginTop: 6 },
  planName: { fontSize: 14, fontWeight: '700' as const, color: t.text, lineHeight: 19 },
  planReason: { fontSize: 12, color: t.textSub, marginTop: 2 },
  planMinutes: { fontSize: 11, fontWeight: '600' as const, color: t.textSub },
  deferredNote: {
    fontSize: 11,
    color: t.textMuted,
    lineHeight: 16,
    marginBottom: SPACE.sm,
    paddingHorizontal: 2,
  },
  emptyPlan: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 16,
    alignItems: 'center' as const,
    marginBottom: 10,
  },
  emptyPlanText: { fontSize: 13, color: t.textSub },
  linkText: { fontSize: 13, fontWeight: '700' as const, color: t.primary, marginTop: 4 },
  weakRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: t.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: t.border,
    padding: 12,
    marginBottom: SPACE.md,
    gap: 10,
  },
  weakMain: { flex: 1 },
  weakName: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  weakMeta: { fontSize: 12, color: t.textSub, marginTop: 2 },
  practiceBtn: {
    backgroundColor: t.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: t.primaryBorder,
  },
  practiceBtnText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  rowCard: {
    backgroundColor: t.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: t.border,
    padding: 12,
    marginBottom: SPACE.md,
  },
  rowTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  rowName: { fontSize: 14, fontWeight: '700' as const, color: t.text, marginTop: 6 },
  rowMeta: { fontSize: 12, color: t.textSub, marginTop: 2 },
  logRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingVertical: 6,
  },
  logName: { flex: 1, fontSize: 13, color: t.text, marginLeft: 2 },
  mutedNote: { fontSize: 13, color: t.textMuted, paddingVertical: 6, marginBottom: 8 },
  subjectChip: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  subjectChipText: { fontSize: 11, fontWeight: '700' as const },
  highChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 2,
    backgroundColor: t.warningSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  highChipText: { fontSize: 10, fontWeight: '700' as const, color: t.warning },
  kindChip: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  kindStudy: { backgroundColor: t.successSoft },
  kindRevise: { backgroundColor: t.purpleSoft },
  kindChipText: { fontSize: 11, fontWeight: '700' as const, color: t.textSub },
  chipRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8, marginBottom: 10 },
  filterChip: {
    backgroundColor: t.elevated,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: t.border,
  },
  filterChipActive: { backgroundColor: t.indigoSoft, borderColor: t.indigo },
  filterChipText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  filterChipTextActive: { color: t.indigo },
  searchInput: {
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: t.text,
    marginBottom: 10,
  },
  groupCard: {
    backgroundColor: t.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: t.border,
    marginBottom: SPACE.md,
    overflow: 'hidden' as const,
  },
  groupHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: 12,
    gap: 6,
  },
  groupName: { flex: 1, fontSize: 14, fontWeight: '700' as const, color: t.text },
  groupMeta: { fontSize: 12, color: t.textSub },
  chapterRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: t.borderSubtle,
    gap: 10,
  },
  chapterNameRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  chapterName: { fontSize: 14, fontWeight: '600' as const, color: t.text, flexShrink: 1 },
  chapterStatus: { fontSize: 12, color: t.textMuted, marginTop: 2 },
  studyBtn: {
    backgroundColor: t.successSoft,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: t.successBorder,
  },
  studyBtnText: { fontSize: 12, fontWeight: '700' as const, color: t.success },
  reviseBtn: {
    backgroundColor: t.indigoSoft,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: t.indigo,
  },
  reviseBtnText: { fontSize: 12, fontWeight: '700' as const, color: t.indigo },
  doneBtn: { backgroundColor: t.elevated, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  doneBtnText: { fontSize: 12, fontWeight: '700' as const, color: t.textMuted },
  examPlanCard: {
    backgroundColor: t.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.border,
    padding: 16,
    marginTop: 10,
    marginBottom: 18,
  },
  planHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, marginBottom: 12 },
  examPlanTitle: { fontSize: 15, fontWeight: '700' as const, color: t.primaryText },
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
});
