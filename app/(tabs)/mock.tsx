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
import { useRouter } from 'expo-router';
import { ExamModeSwitch } from '../../components/ExamModeSwitch';
import { DATA, getPyqPaperCount } from '../../lib/data';
import { FULL_MOCK_TESTS, MOCK_TESTS, RRB_MOCK_TESTS } from '../../lib/mock';
import {
  OfficialPaperMeta,
  deleteOfficialPaper,
  downloadOfficialPaper,
  formatPaperDate,
  getDownloadedPaperIds,
  loadCachedManifest,
  stageShortLabel,
  syncOfficialPapersIndex,
} from '../../lib/officialPapers';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { useAppStore } from '../../store/useAppStore';

export default function MockScreen() {
  const router = useRouter();
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const mockDraft = useAppStore(s => s.mockDraft);
  const clearMockDraft = useAppStore(s => s.clearMockDraft);
  const examHistoryCount = useAppStore(s => s.examHistory.length);
  const cbatHistoryCount = useAppStore(s => s.cbatHistory.length);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const [manifest, setManifest] = useState(() => loadCachedManifest());
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(() => getDownloadedPaperIds());
  const [syncing, setSyncing] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const visibleOfficialPapers = useMemo(() => {
    return manifest.papers
      .filter(p => {
        if (activeExam === 'ssc_cgl') return p.examCategory === 'ssc';
        if (activeExam === 'rrb_ntpc_sm') return p.examCategory === 'railway';
        return true;
      })
      .slice(0, 5);
  }, [manifest.papers, activeExam]);

  const handleSyncPapers = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncMsg(null);
    try {
      const next = await syncOfficialPapersIndex();
      setManifest(next);
      setDownloadedIds(getDownloadedPaperIds());
      setSyncMsg(
        next.papers.length === 0
          ? 'No dated official papers published yet.'
          : `${next.papers.length} official paper${next.papers.length === 1 ? '' : 's'} available.`
      );
    } catch (e: any) {
      setSyncMsg(`Sync failed: ${e?.message ?? 'offline'}`);
    } finally {
      setSyncing(false);
    }
  }, [syncing]);

  const handlePaperAction = useCallback(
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
        Alert.alert('Download failed', e?.message ?? 'Could not download this paper.');
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadedIds, downloadingId, router]
  );

  const handleDeletePaper = useCallback((meta: OfficialPaperMeta) => {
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

  const pyqExams = useMemo(() => {
    const list = DATA.pyq.exams.filter(e => getPyqPaperCount(e.id) > 0);
    if (activeExam === 'ssc_cgl') return list;
    return [...list].sort((a, b) => {
      const aR = a.category === 'railway' ? 0 : 1;
      const bR = b.category === 'railway' ? 0 : 1;
      return aR - bR;
    });
  }, [activeExam]);

  const showSsc = activeExam !== 'rrb_ntpc_sm';
  const showRrb = activeExam !== 'ssc_cgl';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ExamModeSwitch />

      {mockDraft ? (
        <View style={styles.resumeCard}>
          <View style={styles.resumeTop}>
            <Ionicons name="pause-circle" size={22} color={theme.success} />
            <View style={styles.cardCenter}>
              <Text style={styles.resumeTitle}>Resume: {mockDraft.title}</Text>
              <Text style={styles.resumeSub}>
                {mockDraft.answers.filter(a => a !== null).length}/{mockDraft.answers.length} answered · Saved automatically
              </Text>
            </View>
          </View>
          <View style={styles.resumeActions}>
            <TouchableOpacity
              style={styles.resumeBtn}
              onPress={() =>
                router.push({
                  pathname: '/mock/[mockId]',
                  params: { mockId: mockDraft.mockId, resume: '1' },
                })
              }
              activeOpacity={0.85}
            >
              <Ionicons name="play" size={16} color="#fff" />
              <Text style={styles.resumeBtnText}>Resume Mock</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.discardBtn}
              onPress={() =>
                Alert.alert('Discard saved mock?', 'Your saved answers for this attempt will be deleted.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Discard', style: 'destructive', onPress: clearMockDraft },
                ])
              }
              activeOpacity={0.8}
            >
              <Text style={styles.discardBtnText}>Discard</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      <TouchableOpacity
        style={styles.historyBanner}
        onPress={() => router.push('/improve/history' as any)}
        activeOpacity={0.82}
      >
        <Ionicons name="stats-chart" size={20} color={theme.primary} />
        <View style={styles.cardCenter}>
          <Text style={styles.historyTitle}>Mock & CBAT History</Text>
          <Text style={styles.historySub}>
            {examHistoryCount} exams · {cbatHistoryCount} CBAT runs logged
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.textMuted} />
      </TouchableOpacity>

      <View style={styles.infoCard}>
        <View style={styles.infoHeader}>
          <Ionicons name="information-circle" size={20} color={theme.danger} />
          <Text style={styles.infoTitle}>Mock Test Rules</Text>
        </View>
        <Text style={styles.infoDesc}>
          {showSsc && !showRrb
            ? '• +2 marks for each correct answer · −0.5 marks for wrong\n• 60 minutes · No marks deducted for skipped questions\n• No points are awarded for mock tests'
            : !showSsc && showRrb
              ? '• +1 mark for each correct answer · −0.33 (1/3) for wrong\n• CEN 06/2025: 90 min · CEN 08/2026 SM CBT: 120 min · No English section\n• No points are awarded for mock tests'
              : '• SSC CGL: +2 / −0.5 · 60 min (4 × 15-min subject timers on full mocks) | RRB: +1 / −0.33 · 90 min (SM CEN 08/2026: 120 min)\n• No marks deducted for skipped questions · No points awarded'}
        </Text>
      </View>

      {showRrb && (
        <>
          <Text style={styles.sectionTitle}>RRB NTPC & Station Master Mocks</Text>
          <Text style={styles.sectionHint}>
            CEN 06/2025 Graduate CBT-1 (100 Q · 90m) & CBT-2 SM/TA (120 Q · 90m) · CEN 08/2026 Station Master CBT (100 Q · 120m) · +1 / −0.33
          </Text>
          {RRB_MOCK_TESTS.map(mock => (
            <TouchableOpacity
              key={mock.id}
              style={styles.card}
              onPress={() => router.push({ pathname: '/mock/[mockId]', params: { mockId: mock.id } })}
              activeOpacity={0.8}
            >
              <View style={[styles.mockIcon, styles.rrbMockIcon]}>
                <Ionicons name="train" size={22} color={theme.primary} />
              </View>
              <View style={styles.cardCenter}>
                <Text style={styles.cardTitle}>{mock.title}</Text>
                <Text style={styles.cardSub}>{mock.description}</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={theme.primary} />
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={styles.cbatBanner}
            onPress={() => router.push('/study/cbat')}
            activeOpacity={0.85}
          >
            <View style={styles.cbatIcon}>
              <Ionicons name="flash" size={22} color={theme.teal} />
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.cbatTitle}>Station Master CBAT (Psycho Test)</Text>
              <Text style={styles.cbatSub}>
                5 timed practice batteries · official RDSO T-score ≥ 42 · 30% final merit
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={theme.teal} />
          </TouchableOpacity>
        </>
      )}

      {showSsc && (
        <>
          <Text style={[styles.sectionTitle, showRrb && styles.quickTitle]}>SSC Full Mock Tests · 100 Q</Text>
          <Text style={styles.sectionHint}>
            Real Tier-I pattern: 25 Reasoning + 25 GA + 25 Quant + 25 English · 200 marks · 60 min
          </Text>
          {FULL_MOCK_TESTS.map(mock => (
            <TouchableOpacity
              key={mock.id}
              style={styles.card}
              onPress={() => router.push({ pathname: '/mock/[mockId]', params: { mockId: mock.id } })}
              activeOpacity={0.8}
            >
              <View style={[styles.mockIcon, styles.fullMockIcon]}>
                <Ionicons name="ribbon" size={22} color={theme.purple} />
              </View>
              <View style={styles.cardCenter}>
                <Text style={styles.cardTitle}>{mock.title}</Text>
                <Text style={styles.cardSub}>{mock.description}</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={theme.purple} />
            </TouchableOpacity>
          ))}

          <Text style={[styles.sectionTitle, styles.quickTitle]}>Quick Mocks · 40 Q</Text>
          <Text style={styles.sectionHint}>
            Shorter 4-section practice tests to build speed before the full mock
          </Text>
          {MOCK_TESTS.map(mock => (
            <TouchableOpacity
              key={mock.id}
              style={styles.card}
              onPress={() => router.push({ pathname: '/mock/[mockId]', params: { mockId: mock.id } })}
              activeOpacity={0.8}
            >
              <View style={styles.mockIcon}>
                <Ionicons name="trophy" size={22} color={theme.danger} />
              </View>
              <View style={styles.cardCenter}>
                <Text style={styles.cardTitle}>{mock.title}</Text>
                <Text style={styles.cardSub}>{mock.description}</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={theme.primary} />
            </TouchableOpacity>
          ))}
        </>
      )}

      <View style={styles.officialCard}>
        <View style={styles.officialHeader}>
          <View style={styles.cardCenter}>
            <Text style={styles.officialTitle}>Latest Official Papers</Text>
            <Text style={styles.officialSub}>
              {syncMsg
                ? syncMsg
                : manifest.papers.length > 0
                  ? `${manifest.papers.length} dated shift${manifest.papers.length === 1 ? '' : 's'} synced · newest first`
                  : 'Sync to fetch new SSC CGL, CHSL & RRB NTPC shifts'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.syncBtn}
            onPress={handleSyncPapers}
            disabled={syncing}
            activeOpacity={0.85}
          >
            {syncing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="cloud-download-outline" size={14} color="#fff" />
                <Text style={styles.syncBtnText}>Sync</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
        {visibleOfficialPapers.map(meta => {
          const isSaved = downloadedIds.has(meta.id);
          const isBusy = downloadingId === meta.id;
          return (
            <TouchableOpacity
              key={meta.id}
              style={styles.officialRow}
              onPress={() => handlePaperAction(meta)}
              onLongPress={() => (isSaved ? handleDeletePaper(meta) : undefined)}
              activeOpacity={0.8}
            >
              <View style={styles.cardCenter}>
                <Text style={styles.officialRowTitle} numberOfLines={1}>
                  {formatPaperDate(meta.examDate)} · {stageShortLabel(meta.stage)}
                  {meta.shift ? ` · ${meta.shift}` : ''}
                </Text>
                <Text style={styles.officialRowSub} numberOfLines={1}>
                  {meta.title} · {meta.questionCount} Q · {Math.round(meta.sizeBytes / 1024)} KB
                </Text>
              </View>
              {isBusy ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <View style={[styles.paperBadge, isSaved && styles.paperBadgeSaved]}>
                  <Text style={[styles.paperBadgeText, isSaved && styles.paperBadgeTextSaved]}>
                    {isSaved ? 'Start' : 'Get'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Previous Year Papers</Text>
        <TouchableOpacity onPress={() => router.push('/study/pyq')}>
          <Text style={styles.viewAll}>View all</Text>
        </TouchableOpacity>
      </View>
      {pyqExams.map(exam => (
        <TouchableOpacity
          key={exam.id}
          style={styles.card}
          onPress={() => router.push({ pathname: '/study/pyq/[examId]', params: { examId: exam.id } })}
          activeOpacity={0.8}
        >
          <Text style={styles.emoji}>{exam.emoji || '📝'}</Text>
          <View style={styles.cardCenter}>
            <Text style={styles.cardTitle}>{exam.name}</Text>
            <Text style={styles.cardSub}>
              {exam.category ? `${exam.category} · ` : ''}{getPyqPaperCount(exam.id)} full papers available
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
        </TouchableOpacity>
      ))}
      {pyqExams.length === 0 && (
        <Text style={styles.empty}>No previous year papers bundled.</Text>
      )}
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  infoCard: { padding: 14, backgroundColor: t.dangerSoft, borderRadius: 12, borderWidth: 1, borderColor: t.dangerBorder, marginBottom: 20 },
  infoHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, marginBottom: 6 },
  infoTitle: { fontSize: 14, fontWeight: '700' as const, color: t.danger },
  infoDesc: { fontSize: 13, color: t.danger, lineHeight: 20 },
  sectionTitle: { fontSize: 17, fontWeight: '700' as const, color: t.text, marginBottom: 6 },
  sectionHint: { fontSize: 12, color: t.textSub, lineHeight: 18, marginBottom: 10 },
  quickTitle: { marginTop: 14 },
  sectionHeader: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginTop: 20, marginBottom: 10 },
  viewAll: { fontSize: 14, fontWeight: '600' as const, color: t.primary },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, marginBottom: 8 },
  mockIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: t.dangerSoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  fullMockIcon: { backgroundColor: t.purpleSoft },
  rrbMockIcon: { backgroundColor: t.primarySoft },
  cbatBanner: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.tealSoft, borderRadius: 12, borderWidth: 1, borderColor: t.tealBorder, marginTop: 4, marginBottom: 8 },
  cbatIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: t.card, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  cbatTitle: { fontSize: 15, fontWeight: '700' as const, color: t.teal },
  cbatSub: { fontSize: 12, color: t.teal, marginTop: 2 },
  emoji: { fontSize: 26, marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 2 },
  empty: { textAlign: 'center' as const, marginTop: 20, color: t.textMuted },
  resumeCard: { padding: 14, backgroundColor: t.successSoft, borderRadius: 12, borderWidth: 1, borderColor: t.successBorder, marginBottom: 12 },
  resumeTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, marginBottom: 10 },
  resumeTitle: { fontSize: 15, fontWeight: '700' as const, color: t.success },
  resumeSub: { fontSize: 12, color: t.success, marginTop: 2 },
  resumeActions: { flexDirection: 'row' as const, gap: 8 },
  resumeBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.success, borderRadius: 10, paddingVertical: 10 },
  resumeBtnText: { fontSize: 14, fontWeight: '700' as const, color: '#fff' },
  discardBtn: { paddingHorizontal: 14, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: t.card, borderRadius: 10, borderWidth: 1, borderColor: t.border },
  discardBtnText: { fontSize: 13, fontWeight: '600' as const, color: t.danger },
  historyBanner: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, padding: 12, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, marginBottom: 12 },
  historyTitle: { fontSize: 14, fontWeight: '700' as const, color: t.text },
  historySub: { fontSize: 12, color: t.textSub, marginTop: 1 },
  officialCard: { padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, marginTop: 16 },
  officialHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10 },
  officialTitle: { fontSize: 15, fontWeight: '700' as const, color: t.text },
  officialSub: { fontSize: 11, color: t.textSub, marginTop: 2 },
  syncBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, backgroundColor: t.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  syncBtnText: { fontSize: 12, fontWeight: '700' as const, color: '#fff' },
  officialRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: t.borderSubtle },
  officialRowTitle: { fontSize: 13, fontWeight: '700' as const, color: t.text },
  officialRowSub: { fontSize: 11, color: t.textSub, marginTop: 1 },
  paperBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: t.primarySoft, borderWidth: 1, borderColor: t.primaryBorder },
  paperBadgeSaved: { backgroundColor: t.successSoft, borderColor: t.successBorder },
  paperBadgeText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  paperBadgeTextSaved: { color: t.success },
});
