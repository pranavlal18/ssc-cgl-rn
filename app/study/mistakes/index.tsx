import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { isMistakeDue, useAppStore } from '../../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';
import { getQuestionsByQids, type ResolvedQuestion } from '../../../lib/data';

interface MistakeRow {
  /** Canonical stable bank qid, used for retests. */
  qid: string;
  /** Key currently stored in the mistakes map (canonical after migration). */
  storedQid: string;
  count: number;
  lastWrong: number;
  due: boolean;
  intervalDays: number;
  topicId: string;
  topicName: string;
  chapterName: string;
  questionText: string;
  passage: string | null;
}

export default function MistakesScreen() {
  const mistakes = useAppStore(s => s.mistakes);
  const removeMistake = useAppStore(s => s.removeMistake);
  const removeMistakes = useAppStore(s => s.removeMistakes);
  const router = useRouter();
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [dueOnly, setDueOnly] = useState(false);
  const [nowMs] = useState(() => Date.now());
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, true>>({});
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const rows = useMemo<MistakeRow[]>(() => {
    const out: MistakeRow[] = [];
    const entries = Object.entries(mistakes);
    const resolvedMap = getQuestionsByQids(entries.map(([qid]) => qid));
    for (const [qid, entry] of entries) {
      const resolved = resolvedMap.get(qid);
      if (!resolved) continue;
      const { question, topic, chapter } = resolved;
      out.push({
        qid: resolved.qid,
        storedQid: qid,
        count: entry.count,
        lastWrong: entry.lastWrong,
        due: isMistakeDue(entry, nowMs),
        intervalDays: entry.intervalDays ?? 1,
        topicId: topic.id,
        topicName: topic.name,
        chapterName: chapter.name,
        questionText: question.q,
        passage: question.passage ?? null,
      });
    }
    out.sort((a, b) => {
      if (a.due !== b.due) return a.due ? -1 : 1;
      return b.lastWrong - a.lastWrong;
    });
    return out;
  }, [mistakes, nowMs]);

  const totalErrors = rows.reduce((sum, r) => sum + r.count, 0);
  const dueRows = useMemo(() => rows.filter(r => r.due), [rows]);

  const topicFilters = useMemo(() => {
    const map = new Map<string, { topicId: string; name: string; count: number }>();
    for (const row of rows) {
      const existing = map.get(row.topicId);
      if (existing) existing.count += 1;
      else map.set(row.topicId, { topicId: row.topicId, name: row.topicName, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [rows]);

  const activeTopic = selectedTopic && topicFilters.some(t => t.topicId === selectedTopic) ? selectedTopic : null;
  const filtered = rows.filter(r => {
    if (dueOnly && !r.due) return false;
    if (activeTopic && r.topicId !== activeTopic) return false;
    return true;
  });

  const selectedQids = useMemo(
    () => Object.keys(selectedIds).filter(qid => !!mistakes[qid]),
    [selectedIds, mistakes]
  );
  const selectedCount = selectedQids.length;

  const startRetest = (qids: string[]) => {
    if (qids.length === 0) return;
    const unique = Array.from(new Set(qids));
    const resolvedMap = getQuestionsByQids(unique);
    const resolved: { qid: string; res: ResolvedQuestion }[] = [];
    for (const qid of unique) {
      const res = resolvedMap.get(qid);
      if (res) resolved.push({ qid: res.qid, res });
    }
    if (resolved.length === 0) return;
    useAppStore.getState().startCustomQuiz({
      mode: 'retest',
      label: 'Mistake Retest',
      questions: resolved.map(r => r.res.question),
      qids: resolved.map(r => r.qid),
      timeLimitSec: null,
    });
    router.push('/quiz/custom');
  };

  const enterSelection = (qid?: string) => {
    setSelecting(true);
    setSelectedIds(qid ? { [qid]: true } : {});
  };

  const exitSelection = () => {
    setSelecting(false);
    setSelectedIds({});
  };

  const toggleSelected = (qid: string) => {
    setSelectedIds(prev => {
      const next = { ...prev };
      if (next[qid]) delete next[qid];
      else next[qid] = true;
      return next;
    });
  };

  const selectAllShown = () => {
    setSelectedIds(prev => {
      const next = { ...prev };
      for (const r of filtered) next[r.storedQid] = true;
      return next;
    });
  };

  const confirmRemoveOne = (item: MistakeRow) => {
    Alert.alert(
      'Remove this mistake?',
      'It will be removed from your mistakes list. If you get it wrong again later, it will come back automatically.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeMistake(item.storedQid) },
      ]
    );
  };

  const confirmRemoveSelected = () => {
    const ids = selectedQids;
    if (ids.length === 0) return;
    Alert.alert(
      `Remove ${ids.length} question${ids.length === 1 ? '' : 's'}?`,
      'They will be removed from your mistakes list. Any question you get wrong again will come back automatically.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            removeMistakes(ids);
            exitSelection();
          },
        },
      ]
    );
  };

  const handleLongPress = (item: MistakeRow) => {
    if (selecting) {
      toggleSelected(item.storedQid);
      return;
    }
    Alert.alert(
      'Have you learned this question?',
      'Remove it from mistakes if you no longer need to revise it. It comes back automatically if you get it wrong again.',
      [
        { text: 'Keep', style: 'cancel' },
        { text: 'Select more', onPress: () => enterSelection(item.storedQid) },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => setTimeout(() => confirmRemoveOne(item), 150),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerText}>
            <Text style={styles.title}>{selecting ? `${selectedCount} selected` : 'My Mistakes'}</Text>
            <Text style={styles.subtitle}>
              {selecting
                ? 'Tap questions to select or deselect them.'
                : `${totalErrors} total ${totalErrors === 1 ? 'error' : 'errors'} · ${rows.length} unique ${
                    rows.length === 1 ? 'question' : 'questions'
                  }`}
            </Text>
          </View>
          {rows.length > 0 && (
            <TouchableOpacity
              style={[styles.selectBtn, selecting && styles.selectBtnActive]}
              onPress={() => (selecting ? exitSelection() : enterSelection())}
              activeOpacity={0.8}
            >
              <Text style={[styles.selectBtnText, selecting && styles.selectBtnTextActive]}>
                {selecting ? 'Cancel' : 'Select'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {topicFilters.length > 0 && (
        <View style={styles.filterSection}>
          <Text style={styles.filterTitle}>Filter by Topic</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            <TouchableOpacity
              style={[styles.filterChip, !activeTopic && !dueOnly && styles.filterChipActive]}
              onPress={() => {
                setDueOnly(false);
                setSelectedTopic(null);
              }}
            >
              <Text style={[styles.filterChipText, !activeTopic && !dueOnly && styles.filterChipTextActive]}>
                All ({rows.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterChip, dueOnly && styles.filterChipDueActive]}
              onPress={() => setDueOnly(v => !v)}
            >
              <Text style={[styles.filterChipText, dueOnly && styles.filterChipTextActive]}>
                Due Today ({dueRows.length})
              </Text>
            </TouchableOpacity>
            {topicFilters.map(t => (
              <TouchableOpacity
                key={t.topicId}
                style={[styles.filterChip, activeTopic === t.topicId && styles.filterChipActive]}
                onPress={() => setSelectedTopic(t.topicId)}
              >
                <Text style={[styles.filterChipText, activeTopic === t.topicId && styles.filterChipTextActive]}>
                  {t.name} ({t.count})
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {selecting && (
        <View style={styles.selectionBar}>
          <TouchableOpacity
            style={styles.selectionAction}
            onPress={selectAllShown}
            disabled={filtered.length === 0}
            activeOpacity={0.8}
          >
            <Ionicons name="checkbox-outline" size={16} color={theme.primary} />
            <Text style={styles.selectionActionText}>Select all shown ({filtered.length})</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.selectionAction}
            onPress={() => setSelectedIds({})}
            disabled={selectedCount === 0}
            activeOpacity={0.8}
          >
            <Ionicons name="square-outline" size={16} color={theme.textSub} />
            <Text style={[styles.selectionActionText, styles.selectionClearText]}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}

      {!selecting && dueRows.length > 0 && !dueOnly && (
        <TouchableOpacity
          style={styles.dueBtn}
          onPress={() => startRetest(dueRows.map(r => r.qid))}
          activeOpacity={0.85}
        >
          <Ionicons name="alarm-outline" size={18} color="#fff" />
          <Text style={styles.retestBtnText}>Review Due Today ({dueRows.length})</Text>
        </TouchableOpacity>
      )}
      {!selecting && filtered.length > 0 && (
        <TouchableOpacity
          style={styles.retestBtn}
          onPress={() => startRetest(filtered.map(r => r.qid))}
          activeOpacity={0.85}
        >
          <Ionicons name="refresh" size={18} color="#fff" />
          <Text style={styles.retestBtnText}>
            {dueOnly ? `Review Due (${filtered.length})` : `Retest Filtered (${filtered.length})`}
          </Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={filtered}
        keyExtractor={item => item.storedQid}
        contentContainerStyle={[styles.listContent, selecting && styles.listContentSelecting]}
        renderItem={({ item }) => {
          const isSelected = selecting && !!selectedIds[item.storedQid];
          return (
            <TouchableOpacity
              style={[styles.mistakeCard, isSelected && styles.mistakeCardSelected]}
              onPress={() => (selecting ? toggleSelected(item.storedQid) : startRetest([item.qid]))}
              onLongPress={() => handleLongPress(item)}
              delayLongPress={350}
              activeOpacity={0.8}
            >
              <View style={styles.mistakeInfo}>
                <View style={styles.mistakeMeta}>
                  <Text style={styles.mistakeTopic}>{item.topicName}</Text>
                  <Text style={styles.mistakeChapter} numberOfLines={1}>{item.chapterName}</Text>
                </View>
                <View style={styles.mistakeRight}>
                  {selecting ? (
                    <Ionicons
                      name={isSelected ? 'checkbox' : 'square-outline'}
                      size={24}
                      color={isSelected ? theme.primary : theme.textMuted}
                    />
                  ) : null}
                  <View style={styles.mistakeCount}>
                    <Ionicons name="alert-circle" size={14} color={theme.danger} />
                    <Text style={styles.mistakeCountText}>{item.count}x wrong</Text>
                  </View>
                </View>
              </View>
              <Text style={styles.mistakeQuestion} numberOfLines={3}>
                {item.questionText}
              </Text>
              <Text style={styles.retestHint}>
                {selecting
                  ? 'Tap to select or deselect'
                  : item.due
                    ? `Due for SRS review (${item.intervalDays}d box) · Tap to retest`
                    : `Next review in ~${item.intervalDays}d · Tap to retest`}
              </Text>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-circle" size={48} color={theme.success} />
            <Text style={styles.emptyText}>
              {rows.length > 0 && !selecting && activeTopic ? 'No mistakes in this topic' : 'No mistakes yet!'}
            </Text>
            <Text style={styles.emptySub}>
              Wrong answers from practice sets, daily quizzes and marathons appear here for a retest.
            </Text>
          </View>
        }
      />

      {selecting && (
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.removeSelectedBtn, selectedCount === 0 && styles.removeSelectedBtnDisabled]}
            onPress={confirmRemoveSelected}
            disabled={selectedCount === 0}
            activeOpacity={0.85}
          >
            <Ionicons name="trash" size={18} color="#fff" />
            <Text style={styles.removeSelectedText}>
              Remove selected ({selectedCount})
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  header: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  headerTop: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 12 },
  headerText: { flex: 1 },
  title: { fontSize: 22, fontWeight: '700' as const, color: t.text },
  subtitle: { fontSize: 13, color: t.textSub, marginTop: 4 },
  selectBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: t.primaryBorder, backgroundColor: t.primarySoft },
  selectBtnActive: { backgroundColor: t.elevated, borderColor: t.border },
  selectBtnText: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  selectBtnTextActive: { color: t.text },
  filterSection: { paddingBottom: 8 },
  filterTitle: { fontSize: 12, fontWeight: '700' as const, color: t.textSub, paddingHorizontal: 16, marginBottom: 6 },
  filterScroll: { gap: 8, paddingHorizontal: 16 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, backgroundColor: t.card, borderRadius: 18, borderWidth: 1, borderColor: t.border },
  filterChipActive: { backgroundColor: t.primary, borderColor: t.primary },
  filterChipDueActive: { backgroundColor: '#d97706', borderColor: '#d97706' },
  filterChipText: { fontSize: 13, fontWeight: '600' as const, color: t.textSub },
  filterChipTextActive: { color: '#fff' },
  selectionBar: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4 },
  selectionAction: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: t.card, borderWidth: 1, borderColor: t.border },
  selectionActionText: { fontSize: 12, fontWeight: '700' as const, color: t.primary },
  selectionClearText: { color: t.textSub },
  dueBtn: { marginHorizontal: 16, marginTop: 6, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: '#d97706', paddingVertical: 12, borderRadius: 12 },
  retestBtn: { marginHorizontal: 16, marginTop: 8, marginBottom: 4, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.danger, paddingVertical: 13, borderRadius: 12 },
  retestBtnText: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
  listContent: { padding: 16, paddingBottom: 40 },
  listContentSelecting: { paddingBottom: 104 },
  mistakeCard: { backgroundColor: t.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: t.border, marginBottom: 10 },
  mistakeCardSelected: { borderColor: t.primary, backgroundColor: t.primarySoft },
  mistakeInfo: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'flex-start' as const, marginBottom: 8 },
  mistakeMeta: { flex: 1, marginRight: 8 },
  mistakeRight: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  mistakeTopic: { fontSize: 13, fontWeight: '700' as const, color: t.primary },
  mistakeChapter: { fontSize: 12, color: t.textSub, marginTop: 2 },
  mistakeCount: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, backgroundColor: t.dangerSoft, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  mistakeCountText: { fontSize: 11, fontWeight: '700' as const, color: t.danger },
  mistakeQuestion: { fontSize: 14, color: t.text, lineHeight: 20 },
  retestHint: { fontSize: 11, fontWeight: '600' as const, color: t.primary, marginTop: 8 },
  emptyState: { alignItems: 'center' as const, padding: 40 },
  emptyText: { fontSize: 18, fontWeight: '600' as const, color: t.text, marginTop: 12 },
  emptySub: { fontSize: 13, color: t.textSub, marginTop: 4, textAlign: 'center' as const, lineHeight: 19 },
  bottomBar: { position: 'absolute' as const, left: 0, right: 0, bottom: 0, padding: 12, paddingBottom: 16, backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.border },
  removeSelectedBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.danger, paddingVertical: 14, borderRadius: 12 },
  removeSelectedBtnDisabled: { backgroundColor: t.dangerBorder, opacity: 0.6 },
  removeSelectedText: { fontSize: 15, fontWeight: '700' as const, color: '#fff' },
});
