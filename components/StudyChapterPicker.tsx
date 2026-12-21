import React, { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { DATA } from '../lib/data';
import { getStudyCatalog, getStudyStatus, loggedToday, type StudyChapter } from '../lib/study';
import { useAppStore } from '../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../lib/theme';

export interface StudyChapterPickerProps {
  visible: boolean;
  /** Today's local date, passed from the parent so midnight rollover stays in sync. */
  today: string;
  onClose: () => void;
}

type StatusFilter = 'all' | 'unstudied' | 'high' | 'due';

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unstudied', label: 'Unstudied' },
  { id: 'high', label: '★ High' },
  { id: 'due', label: 'Due' },
];

export function StudyChapterPicker({ visible, today, onClose }: StudyChapterPickerProps) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const studyRecords = useAppStore(s => s.studyRecords);
  const studyLog = useAppStore(s => s.studyLog);
  const markStudyStudied = useAppStore(s => s.markStudyStudied);
  const markStudyRevised = useAppStore(s => s.markStudyRevised);
  const undoStudyToday = useAppStore(s => s.undoStudyToday);
  const studyPicks = useAppStore(s => s.studyPicks);
  const addStudyPick = useAppStore(s => s.addStudyPick);
  const removeStudyPick = useAppStore(s => s.removeStudyPick);
  const pickedToday = studyPicks[today] ?? [];

  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  const catalog = useMemo(
    () =>
      getStudyCatalog(
        { bankTopics: DATA.bank.topics, aptSubjects: DATA.aptitude.subjects },
        activeExam
      ),
    [activeExam]
  );

  const q = query.trim().toLowerCase();
  const flatMode = q.length > 0 || statusFilter !== 'all';
  // English chip disappears in RRB mode because the catalogue omits it.
  const activeSubject =
    subject !== 'all' && !catalog.subjects.some(s => s.id === subject) ? 'all' : subject;

  const flatChapters = useMemo(
    () =>
      catalog.chapters.filter(ch => {
        if (activeSubject !== 'all' && ch.subjectId !== activeSubject) return false;
        if (statusFilter === 'unstudied' && studyRecords[ch.key]) return false;
        if (statusFilter === 'high' && ch.importance !== 3) return false;
        if (statusFilter === 'due' && getStudyStatus(studyRecords[ch.key], today).state !== 'due') {
          return false;
        }
        if (
          q &&
          !ch.groupName.toLowerCase().includes(q) &&
          !ch.chapterName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      }),
    [catalog, q, activeSubject, statusFilter, studyRecords, today]
  );

  const groups = useMemo(
    () =>
      catalog.subjects
        .filter(s => activeSubject === 'all' || s.id === activeSubject)
        .flatMap(s =>
          s.groups.map(g => ({
            key: `${s.id}|${g.name}`,
            name: g.name,
            chapters: g.chapters,
          }))
        ),
    [catalog, activeSubject]
  );

  const renderChapter = (ch: StudyChapter, showGroup: boolean) => {
    const isDone = loggedToday(studyLog, today, ch.key);
    const hasRecord = Boolean(studyRecords[ch.key]);
    const isPicked = pickedToday.includes(ch.key);
    return (
      <TouchableOpacity
        key={ch.key}
        style={styles.chapterRow}
        onPress={() => {
          router.push(ch.route as any);
          onClose();
        }}
        activeOpacity={0.85}
      >
        <View style={styles.chapterMain}>
          <Text style={styles.chapterName} numberOfLines={1}>
            {showGroup ? `${ch.groupName} › ${ch.chapterName}` : ch.chapterName}
          </Text>
          <View style={styles.chapterMetaRow}>
            <Text style={styles.chapterStatus}>
              {getStudyStatus(studyRecords[ch.key], today).label}
            </Text>
            {ch.importance === 3 && (
              <View style={styles.highChip}>
                <Ionicons name="star" size={9} color={theme.warning} />
                <Text style={styles.highChipText}>High</Text>
              </View>
            )}
          </View>
        </View>
        <TouchableOpacity
          style={isPicked ? styles.pickedBtn : styles.pickBtn}
          onPress={() => (isPicked ? removeStudyPick(ch.key) : addStudyPick(ch.key))}
          accessibilityLabel={isPicked ? 'Remove from plan' : 'Add to plan'}
          activeOpacity={0.8}
        >
          <Ionicons
            name={isPicked ? 'checkmark' : 'add'}
            size={12}
            color={isPicked ? theme.success : theme.indigo}
          />
          <Text style={isPicked ? styles.pickedBtnText : styles.pickBtnText}>
            {isPicked ? 'Added' : 'Plan'}
          </Text>
        </TouchableOpacity>
        {isDone ? (
          <TouchableOpacity
            style={styles.doneBtn}
            onPress={() => undoStudyToday(ch.key, today)}
            accessibilityLabel="Done today, tap to undo"
            activeOpacity={0.8}
          >
            <Text style={styles.doneBtnText}>Done ✓</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={hasRecord ? styles.reviseBtn : styles.studyBtn}
            onPress={() => (hasRecord ? markStudyRevised(ch.key) : markStudyStudied(ch.key))}
            activeOpacity={0.8}
          >
            <Text style={hasRecord ? styles.reviseBtnText : styles.studyBtnText}>
              {hasRecord ? 'Revise' : 'Studied'}
            </Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Pick a chapter</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={22} color={theme.textSub} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search" size={16} color={theme.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Filter chapters…"
              placeholderTextColor={theme.textMuted}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              autoCapitalize="none"
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close-circle" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <TouchableOpacity
              style={[styles.filterChip, activeSubject === 'all' && styles.filterChipActive]}
              onPress={() => setSubject('all')}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.filterChipText, activeSubject === 'all' && styles.filterChipTextActive]}
              >
                All
              </Text>
            </TouchableOpacity>
            {catalog.subjects.map(s => (
              <TouchableOpacity
                key={s.id}
                style={[styles.filterChip, activeSubject === s.id && styles.filterChipActive]}
                onPress={() => setSubject(s.id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    activeSubject === s.id && styles.filterChipTextActive,
                  ]}
                >
                  {s.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {STATUS_FILTERS.map(f => (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterChip, statusFilter === f.id && styles.filterChipActive]}
                onPress={() => setStatusFilter(f.id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === f.id && styles.filterChipTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {catalog.chapters.length === 0 ? (
            <Text style={styles.empty}>Study catalogue is still loading.</Text>
          ) : flatMode ? (
            <FlatList
              data={flatChapters}
              keyExtractor={ch => ch.key}
              renderItem={({ item }) => renderChapter(item, true)}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              ListEmptyComponent={<Text style={styles.empty}>No chapters match this filter.</Text>}
              style={styles.list}
            />
          ) : (
            <FlatList
              data={groups}
              keyExtractor={g => g.key}
              renderItem={({ item: g }) => (
                <View style={styles.groupCard}>
                  <TouchableOpacity
                    style={styles.groupHeader}
                    onPress={() => setExpandedGroup(expandedGroup === g.key ? null : g.key)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={expandedGroup === g.key ? 'chevron-down' : 'chevron-forward'}
                      size={15}
                      color={theme.textSub}
                    />
                    <Text style={styles.groupName}>{g.name}</Text>
                    <Text style={styles.groupMeta}>
                      {g.chapters.filter(ch => studyRecords[ch.key]).length}/{g.chapters.length}
                    </Text>
                  </TouchableOpacity>
                  {expandedGroup === g.key && g.chapters.map(ch => renderChapter(ch, false))}
                </View>
              )}
              ListEmptyComponent={<Text style={styles.empty}>No chapters yet.</Text>}
              style={styles.list}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (t: AppTheme) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' as const },
  sheet: {
    maxHeight: '85%' as const,
    backgroundColor: t.bg,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    paddingBottom: 24,
  },
  sheetHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 12,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700' as const, color: t.text },
  searchWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  searchInput: { flex: 1, paddingVertical: 8, fontSize: 14, color: t.text },
  chipRow: { gap: 6, paddingBottom: 10 },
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
  list: { flexGrow: 0 },
  empty: { fontSize: 13, color: t.textMuted, paddingVertical: 24, textAlign: 'center' as const },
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
  chapterMain: { flex: 1 },
  chapterName: { fontSize: 14, fontWeight: '600' as const, color: t.text },
  chapterMetaRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, marginTop: 2 },
  chapterStatus: { fontSize: 12, color: t.textMuted },
  highChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 2,
    backgroundColor: t.warningSoft,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  highChipText: { fontSize: 9, fontWeight: '700' as const, color: t.warning },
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
  pickBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 2,
    backgroundColor: t.indigoSoft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: t.indigo,
  },
  pickBtnText: { fontSize: 11, fontWeight: '700' as const, color: t.indigo },
  pickedBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 2,
    backgroundColor: t.successSoft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: t.successBorder,
  },
  pickedBtnText: { fontSize: 11, fontWeight: '700' as const, color: t.success },
});
