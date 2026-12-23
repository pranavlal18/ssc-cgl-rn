import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  DATA,
  getPYQExam,
  getPyqPaperMetas,
  getPyqSubjectWise,
} from '@/lib/data';
import {
  OfficialPaperMeta,
  deleteOfficialPaper,
  downloadOfficialPaper,
  formatPaperDate,
  getDownloadedPaperIds,
  loadCachedManifest,
  stageShortLabel,
  syncOfficialPapersIndex,
} from '@/lib/officialPapers';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { param } from '@/lib/utils';

function setLabel(setIndex: number): string {
  const file = DATA.pyq.sets[setIndex]?.file ?? '';
  const base = file.split('/').pop()?.replace(/\.json$/i, '') ?? '';
  const m = /(\d+)$/.exec(base);
  if (m) return `Set ${Number(m[1])}`;
  return base ? base.replace(/[_-]+/g, ' ') : `Set ${setIndex + 1}`;
}

export default function PYQExamScreen() {
  const params = useLocalSearchParams<{ examId?: string }>();
  const examId = param(params.examId);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const [tab, setTab] = useState<'papers' | 'subjects'>('papers');

  const exam = getPYQExam(examId);
  const papers = useMemo(() => getPyqPaperMetas(examId), [examId]);
  const groups = useMemo(() => getPyqSubjectWise(examId), [examId]);
  const isRailway = exam?.category === 'railway';

  const supportsDatedPapers = examId === 'ssc_cgl' || examId === 'ssc_chsl' || examId === 'rrb_ntpc';
  const [manifest, setManifest] = useState(() => loadCachedManifest());
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(() => getDownloadedPaperIds());
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [openYear, setOpenYear] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const datedForExam = useMemo(() => {
    if (!supportsDatedPapers) return [];
    return manifest.papers.filter(
      p => p.examId === examId && (stageFilter === 'all' || p.stage === stageFilter)
    );
  }, [supportsDatedPapers, manifest.papers, examId, stageFilter]);

  const datedByYear = useMemo(() => {
    const map = new Map<string, OfficialPaperMeta[]>();
    for (const p of datedForExam) {
      const y = p.examDate.slice(0, 4) || 'Other';
      const arr = map.get(y);
      if (arr) arr.push(p);
      else map.set(y, [p]);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [datedForExam]);

  const activeYear = openYear ?? datedByYear[0]?.[0] ?? null;

  const handleSync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const next = await syncOfficialPapersIndex();
      setManifest(next);
      setDownloadedIds(getDownloadedPaperIds());
    } catch (e: any) {
      Alert.alert('Sync failed', e?.message ?? 'Could not fetch official papers index.');
    } finally {
      setSyncing(false);
    }
  }, [syncing]);

  const handleOpenDated = useCallback(
    async (meta: OfficialPaperMeta) => {
      if (downloadedIds.has(meta.id)) {
        router.push({ pathname: '/mock/[mockId]', params: { mockId: meta.id } });
        return;
      }
      if (downloadingId) return;
      setDownloadingId(meta.id);
      try {
        await downloadOfficialPaper(meta);
        setDownloadedIds(getDownloadedPaperIds());
      } catch (e: any) {
        Alert.alert('Download failed', e?.message ?? 'Could not download paper.');
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadedIds, downloadingId, router]
  );

  const handleDeleteDated = useCallback((meta: OfficialPaperMeta) => {
    Alert.alert('Remove downloaded paper?', meta.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          deleteOfficialPaper(meta.id);
          setDownloadedIds(getDownloadedPaperIds());
        },
      },
    ]);
  }, []);

  if (!exam) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Previous Papers' }} />
        <Text style={styles.error}>Exam not found</Text>
      </View>
    );
  }

  const totalQuestions = papers.length > 0 ? papers[0].questionCount : 0;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: exam.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.examIcon}>
            <Text style={styles.emoji}>{exam.emoji || '📝'}</Text>
          </View>
          <View style={styles.examInfo}>
            <Text style={styles.examTitle}>{exam.name}</Text>
            <Text style={styles.examSub}>
              {papers.length} full {papers.length === 1 ? 'paper' : 'papers'}
              {totalQuestions > 0 ? ` · ${totalQuestions} questions each` : ''} ·{' '}
              {isRailway ? '+1 / −0.33 marking' : '+2 / −0.5 marking'}
            </Text>
          </View>
        </View>

        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, tab === 'papers' && styles.tabActive]}
            onPress={() => setTab('papers')}
          >
            <Text style={[styles.tabText, tab === 'papers' && styles.tabTextActive]}>Full Papers</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, tab === 'subjects' && styles.tabActive]}
            onPress={() => setTab('subjects')}
          >
            <Text style={[styles.tabText, tab === 'subjects' && styles.tabTextActive]}>Subject-wise</Text>
          </TouchableOpacity>
        </View>

        {tab === 'papers' ? (
          <>
            {supportsDatedPapers && (
              <View style={styles.datedSection}>
                <View style={styles.datedHeader}>
                  <Text style={styles.datedTitle}>Dated Official Papers</Text>
                  <TouchableOpacity
                    style={styles.syncChip}
                    onPress={handleSync}
                    disabled={syncing}
                  >
                    {syncing ? (
                      <ActivityIndicator size="small" color={theme.primary} />
                    ) : (
                      <>
                        <Ionicons name="refresh" size={13} color={theme.primary} />
                        <Text style={styles.syncChipText}>Sync</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>

                <View style={styles.stageRow}>
                  {(isRailway
                    ? [
                        { id: 'all', label: 'All' },
                        { id: 'cbt1', label: 'CBT-1' },
                        { id: 'cbt2_level6', label: 'CBT-2 · SM' },
                      ]
                    : [
                        { id: 'all', label: 'All' },
                        { id: 'tier1', label: 'Tier-I' },
                        { id: 'tier2', label: 'Tier-II' },
                      ]
                  ).map(st => {
                    const act = stageFilter === st.id;
                    return (
                      <TouchableOpacity
                        key={st.id}
                        style={[styles.stageChip, act && styles.stageChipActive]}
                        onPress={() => setStageFilter(st.id)}
                      >
                        <Text style={[styles.stageChipText, act && styles.stageChipTextActive]}>
                          {st.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {datedByYear.length === 0 ? (
                  <Text style={styles.datedEmpty}>
                    No dated official papers published for this exam yet. Tap Sync after new shifts are added.
                  </Text>
                ) : (
                  datedByYear.map(([year, list]) => {
                    const isOpen = activeYear === year;
                    return (
                      <View key={year} style={styles.yearCard}>
                        <TouchableOpacity
                          style={styles.yearHead}
                          onPress={() => setOpenYear(isOpen ? '__none__' : year)}
                        >
                          <Text style={styles.yearTitle}>
                            {year} ({list.length} shift{list.length === 1 ? '' : 's'})
                          </Text>
                          <Ionicons
                            name={isOpen ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={theme.textSub}
                          />
                        </TouchableOpacity>
                        {isOpen &&
                          list.map(meta => {
                            const saved = downloadedIds.has(meta.id);
                            const busy = downloadingId === meta.id;
                            return (
                              <TouchableOpacity
                                key={meta.id}
                                style={styles.datedRow}
                                onPress={() => handleOpenDated(meta)}
                                onLongPress={() => (saved ? handleDeleteDated(meta) : undefined)}
                              >
                                <View style={styles.paperCenter}>
                                  <Text style={styles.paperTitle}>
                                    {formatPaperDate(meta.examDate)}
                                    {meta.shift ? ` · ${meta.shift}` : ''}
                                  </Text>
                                  <Text style={styles.paperSub}>
                                    {stageShortLabel(meta.stage)} · {meta.questionCount} Q ·{' '}
                                    {Math.round(meta.durationSec / 60)} min ·{' '}
                                    {Math.round(meta.sizeBytes / 1024)} KB
                                  </Text>
                                </View>
                                {busy ? (
                                  <ActivityIndicator size="small" color={theme.primary} />
                                ) : (
                                  <View style={[styles.dlPill, saved && styles.dlPillSaved]}>
                                    <Text style={[styles.dlPillText, saved && styles.dlPillTextSaved]}>
                                      {saved ? 'Start' : 'Get'}
                                    </Text>
                                  </View>
                                )}
                              </TouchableOpacity>
                            );
                          })}
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {papers.length === 0 ? (
              <Text style={styles.empty}>No full papers are bundled for this exam yet.</Text>
            ) : (
              papers.map(paper => (
                <TouchableOpacity
                  key={paper.index}
                  style={styles.paperCard}
                  onPress={() =>
                    router.push({
                      pathname: '/study/pyq/[examId]/[paperIndex]',
                      params: { examId, paperIndex: String(paper.index) },
                    })
                  }
                  activeOpacity={0.8}
                >
                  <View style={styles.paperLeft}>
                    <Text style={styles.paperNumber}>{paper.index + 1}</Text>
                  </View>
                  <View style={styles.paperCenter}>
                    <Text style={styles.paperTitle}>Paper {paper.index + 1}</Text>
                    <Text style={styles.paperSub}>
                      {paper.sectionCount} sections · {paper.questionCount} questions ·{' '}
                      {isRailway ? '90 min' : '60 min'}
                    </Text>
                  </View>
                  <Ionicons name="play-circle" size={28} color={theme.primary} />
                </TouchableOpacity>
              ))
            )}
          </>
        ) : groups.length === 0 ? (
          <Text style={styles.empty}>No subject-wise sets are bundled for this exam yet.</Text>
        ) : (
          groups.map(group => (
            <View key={group.id} style={styles.groupCard}>
              <Text style={styles.groupTitle}>{group.name}</Text>
              {group.topics.map(topic => (
                <View key={topic.id} style={styles.topicBlock}>
                  <Text style={styles.topicName}>{topic.name}</Text>
                  <View style={styles.setGrid}>
                    {topic.sets.map(set => (
                      <TouchableOpacity
                        key={set.setIndex}
                        style={styles.setChip}
                        onPress={() =>
                          router.push({
                            pathname: '/study/pyq/[examId]/set/[setIdx]',
                            params: { examId, setIdx: String(set.setIndex) },
                          })
                        }
                        activeOpacity={0.8}
                      >
                        <Text style={styles.setChipTitle}>{setLabel(set.setIndex)}</Text>
                        <Text style={styles.setChipSub}>{set.questionCount} Q</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ))
        )}

        <View style={styles.noteBox}>
          <Ionicons name="information-circle" size={16} color={theme.primaryText} />
          <Text style={styles.noteText}>
            Full papers mix one set from every section. Subject-wise sets are timed at 15 minutes per 20 questions. No points are awarded for papers.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 48 },
  header: { flexDirection: 'row' as const, alignItems: 'center' as const, marginBottom: 16 },
  examIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: t.warningSoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  emoji: { fontSize: 26 },
  examInfo: { flex: 1 },
  examTitle: { fontSize: 20, fontWeight: '700' as const, color: t.text },
  examSub: { fontSize: 12, color: t.textSub, marginTop: 3, lineHeight: 17 },
  tabs: { flexDirection: 'row' as const, backgroundColor: t.elevated, borderRadius: 12, padding: 4, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' as const },
  tabActive: { backgroundColor: t.card },
  tabText: { fontSize: 14, fontWeight: '600' as const, color: t.textSub },
  tabTextActive: { color: t.primary, fontWeight: '700' as const },
  paperCard: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, marginBottom: 8 },
  paperLeft: { width: 40, height: 40, borderRadius: 12, backgroundColor: t.primarySoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  paperNumber: { fontSize: 15, fontWeight: '800' as const, color: t.primary },
  paperCenter: { flex: 1, marginRight: 8 },
  paperTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text },
  paperSub: { fontSize: 12, color: t.textSub, marginTop: 2 },
  groupCard: { backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 14, marginBottom: 12 },
  groupTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  topicBlock: { marginBottom: 10 },
  topicName: { fontSize: 13, fontWeight: '600' as const, color: t.textSub, marginBottom: 8 },
  setGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  setChip: { width: '30%' as const, flexGrow: 1, backgroundColor: t.cardAlt, borderRadius: 10, borderWidth: 1, borderColor: t.border, paddingVertical: 10, alignItems: 'center' as const },
  setChipTitle: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  setChipSub: { fontSize: 11, color: t.textSub, marginTop: 1 },
  noteBox: { flexDirection: 'row' as const, gap: 8, backgroundColor: t.primarySoft, borderRadius: 10, padding: 12, marginTop: 4, alignItems: 'flex-start' as const, borderWidth: 1, borderColor: t.primaryBorder },
  noteText: { flex: 1, fontSize: 12, color: t.primaryText, lineHeight: 17 },
  empty: { textAlign: 'center' as const, marginTop: 24, color: t.textMuted, marginBottom: 12 },
  error: { textAlign: 'center' as const, marginTop: 40, color: t.danger },
  datedSection: { marginBottom: 14 },
  datedHeader: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginBottom: 8 },
  datedTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text },
  syncChip: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: t.primarySoft, borderWidth: 1, borderColor: t.primaryBorder },
  syncChipText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  stageRow: { flexDirection: 'row' as const, gap: 8, marginBottom: 10 },
  stageChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: t.card, borderWidth: 1, borderColor: t.border },
  stageChipActive: { backgroundColor: t.primary, borderColor: t.primary },
  stageChipText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  stageChipTextActive: { color: '#fff' },
  datedEmpty: { fontSize: 12, color: t.textMuted, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12 },
  yearCard: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, marginBottom: 8, overflow: 'hidden' as const },
  yearHead: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, padding: 12, backgroundColor: t.elevated },
  yearTitle: { fontSize: 13, fontWeight: '700' as const, color: t.text },
  datedRow: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 12, borderTopWidth: 1, borderTopColor: t.borderSubtle },
  dlPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: t.primarySoft, borderWidth: 1, borderColor: t.primaryBorder },
  dlPillSaved: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  dlPillText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  dlPillTextSaved: { color: t.success },
});
