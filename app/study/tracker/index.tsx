import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { DATA } from '../../../lib/data';
import { rankWeakChapters } from '../../../lib/stats';
import {
  getDueItems,
  getStudyCatalog,
  getStudyStatus,
  getStudySuggestions,
  getSubjectCoverage,
  loggedToday,
  type StudySuggestion,
} from '../../../lib/study';
import { formatDateISO, getTodayISO } from '../../../lib/utils';
import { useAppStore } from '../../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';

const DUE_PREVIEW = 5;

export default function StudyTrackerScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const studyRecords = useAppStore(s => s.studyRecords);
  const studyLog = useAppStore(s => s.studyLog);
  const chapterStats = useAppStore(s => s.chapterStats);
  const mistakes = useAppStore(s => s.mistakes);
  const markStudyStudied = useAppStore(s => s.markStudyStudied);
  const markStudyRevised = useAppStore(s => s.markStudyRevised);
  const resetStudyItem = useAppStore(s => s.resetStudyItem);

  const [tick, setTick] = useState(0);
  const [roll, setRoll] = useState(0);
  const [suggestions, setSuggestions] = useState<StudySuggestion[] | null>(null);
  const [showAllDue, setShowAllDue] = useState(false);
  const [browseSubject, setBrowseSubject] = useState<string>('all');
  const [browseQuery, setBrowseQuery] = useState('');
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const browseOffsetRef = useRef(0);

  // Refresh date-sensitive data on every focus (midnight rollover, returning from a chapter).
  useFocusEffect(
    useCallback(() => {
      setTick(t => t + 1);
    }, [])
  );

  // eslint-disable-next-line react-hooks/exhaustive-deps -- tick forces a date refresh on focus
  const todayISO = useMemo(() => getTodayISO(), [tick]);

  const catalog = useMemo(
    () =>
      getStudyCatalog(
        { bankTopics: DATA.bank.topics, aptSubjects: DATA.aptitude.subjects },
        activeExam
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeExam, tick]
  );

  const coverage = useMemo(
    () => getSubjectCoverage(catalog, studyRecords),
    [catalog, studyRecords]
  );

  const dueItems = useMemo(
    () => getDueItems(catalog, studyRecords, todayISO),
    [catalog, studyRecords, todayISO]
  );

  const weakChapters = useMemo(
    () => rankWeakChapters({ chapterStats, mistakes }, 50),
    [chapterStats, mistakes]
  );

  const todayLogEntries = useMemo(() => {
    const day = studyLog[todayISO] ?? [];
    // Newest-first.
    return [...day].reverse().map(entry => {
      const ch = catalog.byKey[entry.key];
      return {
        key: entry.key,
        isRevise: entry.kind === 'revise',
        name: ch ? `${ch.groupName} › ${ch.chapterName}` : entry.key.startsWith('english|') ? 'English chapter' : entry.key,
        subjectLabel: ch ? ch.subjectLabel : 'Chapter',
        subjectColor: ch ? ch.subjectColor : theme.textMuted,
      };
    });
  }, [studyLog, todayISO, catalog, theme.textMuted]);

  // Suggestions snapshot: refresh only on roll/date/exam changes, never after marking.
  const suggestionDeps = `${todayISO}|${activeExam}|${roll}`;
  const [suggestionDepsPrev, setSuggestionDepsPrev] = useState(suggestionDeps);
  if (suggestionDeps !== suggestionDepsPrev) {
    setSuggestionDepsPrev(suggestionDeps);
    setSuggestions(
      getStudySuggestions(
        { todayISO, records: studyRecords, log: studyLog, catalog, weakChapters, roll },
        3
      )
    );
  } else if (suggestions === null) {
    setSuggestions(
      getStudySuggestions(
        { todayISO, records: studyRecords, log: studyLog, catalog, weakChapters, roll },
        3
      )
    );
  }

  // If the active subject filter disappears (e.g. English hidden after switching to RRB), fall back to All.
  const effectiveBrowseSubject = useMemo(() => {
    if (browseSubject === 'all') return 'all';
    return catalog.subjects.some(s => s.id === browseSubject) ? browseSubject : 'all';
  }, [browseSubject, catalog]);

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
      if (effectiveBrowseSubject !== 'all' && group.subjectId !== effectiveBrowseSubject) return false;
      if (!q) return true;
      return (
        group.name.toLowerCase().includes(q) ||
        group.chapters.some(ch => ch.chapterName.toLowerCase().includes(q))
      );
    });
  }, [catalog, effectiveBrowseSubject, browseQuery]);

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

  const scrollToBrowse = () => {
    scrollRef.current?.scrollTo({ y: Math.max(0, browseOffsetRef.current - 12), animated: true });
  };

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
    const done = loggedToday(studyLog, todayISO, key);
    if (done) {
      return (
        <View style={styles.doneBtn}>
          <Text style={styles.doneBtnText}>Done today ✓</Text>
        </View>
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
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Coverage */}
      <View style={styles.coverageCard}>
        <Text style={styles.coverageTitle}>Your coverage</Text>
        {coverage.map(row => (
          <View key={row.subjectId} style={styles.coverageRow}>
            <View style={[styles.dot, { backgroundColor: row.color }]} />
            <Text style={styles.coverageLabel}>{row.label}</Text>
            <Text style={styles.coverageValue}>
              {row.studied}/{row.total} studied · {row.revised} revised
            </Text>
          </View>
        ))}
      </View>

      {/* Suggestions */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>What should I study today?</Text>
        <TouchableOpacity
          style={styles.anotherBtn}
          onPress={() => setRoll(r => r + 1)}
          activeOpacity={0.8}
        >
          <Ionicons name="refresh" size={14} color={theme.indigo} />
          <Text style={styles.anotherBtnText}>Another</Text>
        </TouchableOpacity>
      </View>

      {(suggestions ?? []).length === 0 ? (
        <View style={styles.sugEmptyCard}>
          <Text style={styles.sugEmptyText}>All caught up! Nothing is due or pending today.</Text>
          <TouchableOpacity onPress={scrollToBrowse} activeOpacity={0.8}>
            <Text style={styles.linkText}>Pick a chapter yourself ↓</Text>
          </TouchableOpacity>
        </View>
      ) : (
        (suggestions ?? []).map(s => (
          <TouchableOpacity
            key={`${s.key}|${s.kind}|${s.reasonLabel}`}
            style={styles.sugCard}
            onPress={() => router.push(s.route as any)}
            activeOpacity={0.85}
          >
            <View style={styles.sugTop}>
              <View style={[styles.subjectChip, { backgroundColor: s.subjectColor + '22' }]}>
                <Text style={[styles.subjectChipText, { color: s.subjectColor }]}>
                  {s.subjectLabel}
                </Text>
              </View>
              {s.importance === 3 && (
                <View style={styles.highChip}>
                  <Ionicons name="star" size={10} color={theme.warning} />
                  <Text style={styles.highChipText}>High</Text>
                </View>
              )}
              <View style={{ flex: 1 }} />
              {renderMarkButton(s.key, s.action)}
            </View>
            <Text style={styles.sugName}>
              {s.groupName} › {s.chapterName}
            </Text>
            <Text style={styles.sugReason}>{s.reasonLabel}</Text>
            <Text style={styles.sugStatus}>{s.status}</Text>
          </TouchableOpacity>
        ))
      )}

      <TouchableOpacity style={styles.pickSelf} onPress={scrollToBrowse} activeOpacity={0.8}>
        <Text style={styles.pickSelfText}>Pick for myself ↓</Text>
      </TouchableOpacity>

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
            const status = getStudyStatus(d.record, todayISO);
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
        <Text style={styles.sectionTitle}>Today · {formatDateISO(todayISO)}</Text>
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
      <View
        onLayout={e => {
          browseOffsetRef.current = e.nativeEvent.layout.y;
        }}
      >
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Browse</Text>
        </View>
        <View style={styles.chipRow}>
          <TouchableOpacity
            style={[styles.filterChip, effectiveBrowseSubject === 'all' && styles.filterChipActive]}
            onPress={() => setBrowseSubject('all')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.filterChipText,
                effectiveBrowseSubject === 'all' && styles.filterChipTextActive,
              ]}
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
                <Text
                  style={[styles.filterChipText, active && styles.filterChipTextActive]}
                >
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
                  const status = getStudyStatus(studyRecords[ch.key], todayISO);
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
                      {renderMarkButton(
                        ch.key,
                        studyRecords[ch.key] ? 'revise' : 'study'
                      )}
                    </TouchableOpacity>
                  );
                })}
            </View>
          );
        })}
        {browseGroups.length === 0 && (
          <Text style={styles.mutedNote}>No chapters match this filter.</Text>
        )}
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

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
  coverageCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 14,
    marginBottom: 18,
  },
  coverageTitle: { fontSize: 13, fontWeight: '700' as const, color: t.textSub, marginBottom: 10 },
  coverageRow: { flexDirection: 'row' as const, alignItems: 'center' as const, paddingVertical: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  coverageLabel: { width: 86, fontSize: 14, fontWeight: '700' as const, color: t.text },
  coverageValue: { flex: 1, fontSize: 13, color: t.textSub, textAlign: 'right' as const },
  sectionHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 10,
    marginTop: 6,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text },
  anotherBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: t.indigoSoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  anotherBtnText: { fontSize: 12, fontWeight: '700' as const, color: t.indigo },
  sugCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 14,
    marginBottom: 10,
  },
  sugTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  sugName: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: t.text,
    marginTop: 8,
    lineHeight: 20,
  },
  sugReason: { fontSize: 13, color: t.textSub, marginTop: 3 },
  sugStatus: { fontSize: 12, color: t.textMuted, marginTop: 2 },
  sugEmptyCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 16,
    alignItems: 'center' as const,
    marginBottom: 10,
  },
  sugEmptyText: { fontSize: 13, color: t.textSub, textAlign: 'center' as const },
  linkText: { fontSize: 13, fontWeight: '700' as const, color: t.indigo, marginTop: 8 },
  pickSelf: { alignItems: 'center' as const, paddingVertical: 6, marginBottom: 6 },
  pickSelfText: { fontSize: 13, fontWeight: '700' as const, color: t.indigo },
  rowCard: {
    backgroundColor: t.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: t.border,
    padding: 12,
    marginBottom: 8,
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
  mutedNote: { fontSize: 13, color: t.textMuted, paddingVertical: 6 },
  chipRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8, marginBottom: 10 },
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
    marginBottom: 8,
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
  doneBtn: {
    backgroundColor: t.elevated,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  doneBtnText: { fontSize: 12, fontWeight: '700' as const, color: t.textMuted },
});
