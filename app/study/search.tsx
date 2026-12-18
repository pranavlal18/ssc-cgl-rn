import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  DATA,
  Question,
  getChapterQuestionCount,
  getPyqPaperCount,
  countAptitudeChapter,
  searchBankQuestions,
  searchOneLinerItems,
} from '../../lib/data';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { formatNumber } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';

type SearchKind = 'all' | 'chapters' | 'oneliners' | 'exams' | 'questions';

type SearchResult =
  | {
      key: string;
      kind: 'chapter';
      badge: string;
      title: string;
      subtitle: string;
      onPress: () => void;
    }
  | {
      key: string;
      kind: 'oneliner';
      badge: string;
      title: string;
      subtitle: string;
      onPress: () => void;
    }
  | {
      key: string;
      kind: 'exam';
      badge: string;
      title: string;
      subtitle: string;
      onPress: () => void;
    }
  | {
      key: string;
      kind: 'question';
      badge: string;
      title: string;
      subtitle: string;
      question: Question;
      qid: string;
      onPress: () => void;
    };

const FILTERS: { id: SearchKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'chapters', label: 'Chapters' },
  { id: 'oneliners', label: 'One-Liners' },
  { id: 'exams', label: 'PYQ Exams' },
  { id: 'questions', label: 'Questions' },
];

const MAX_GROUP_ITEMS = 25;

export default function SearchScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const startCustomQuiz = useAppStore(s => s.startCustomQuiz);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const excludeEnglish = activeExam === 'rrb_ntpc_sm';
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filter, setFilter] = useState<SearchKind>('all');

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query), 180);
    return () => clearTimeout(id);
  }, [query]);

  const trimmed = debouncedQuery.trim().toLowerCase();

  const results = useMemo<{ items: SearchResult[]; matchedQuestions: { question: Question; qid: string }[] }>(() => {
    if (trimmed.length < 2) {
      return { items: [], matchedQuestions: [] };
    }

    const items: SearchResult[] = [];
    const matchedQuestions: { question: Question; qid: string }[] = [];

    if (filter === 'all' || filter === 'exams') {
      let count = 0;
      for (const exam of DATA.pyq.exams) {
        if (count >= MAX_GROUP_ITEMS) break;
        const papers = getPyqPaperCount(exam.id);
        if (papers === 0) continue;
        const hay = `${exam.name} ${exam.category ?? ''} ${exam.id}`.toLowerCase();
        if (!hay.includes(trimmed)) continue;
        count++;
        items.push({
          key: `exam:${exam.id}`,
          kind: 'exam',
          badge: 'PYQ Exam',
          title: `${exam.emoji ? `${exam.emoji} ` : ''}${exam.name}`,
          subtitle: `${papers} full ${papers === 1 ? 'paper' : 'papers'} · Subject-wise sets`,
          onPress: () =>
            router.push({ pathname: '/study/pyq/[examId]', params: { examId: exam.id } }),
        });
      }
    }

    if (filter === 'all' || filter === 'chapters') {
      let count = 0;
      for (const topic of DATA.bank.topics) {
        if (excludeEnglish && topic.id === 'english') continue;
        for (const ch of topic.chapters) {
          if (count >= MAX_GROUP_ITEMS) break;
          const hay = `${topic.name} ${ch.name}`.toLowerCase();
          if (!hay.includes(trimmed)) continue;
          count++;
          items.push({
            key: `ch:${topic.id}:${ch.id}`,
            kind: 'chapter',
            badge: topic.name,
            title: ch.name,
            subtitle: `${formatNumber(getChapterQuestionCount(ch))} Practice Questions`,
            onPress: () =>
              router.push({
                pathname: '/chapter/[topicId]/[chapterId]',
                params: { topicId: topic.id, chapterId: ch.id },
              }),
          });
        }
        if (count >= MAX_GROUP_ITEMS) break;
      }

      let aptCount = 0;
      for (const sub of DATA.aptitude.subjects) {
        for (const ch of sub.chapters) {
          if (aptCount >= 15) break;
          const hay = `${sub.name} ${ch.name}`.toLowerCase();
          if (!hay.includes(trimmed)) continue;
          aptCount++;
          items.push({
            key: `apt:${sub.id}:${ch.id}`,
            kind: 'chapter',
            badge: `Aptitude · ${sub.name}`,
            title: `${ch.emoji ? `${ch.emoji} ` : ''}${ch.name}`,
            subtitle: `${ch.types.length} Types · ${formatNumber(countAptitudeChapter(ch))} Questions`,
            onPress: () =>
              router.push({
                pathname: '/study/aptitude/[subjectId]/[chapterId]',
                params: { subjectId: sub.id, chapterId: ch.id },
              }),
          });
        }
      }
    }

    if (filter === 'all' || filter === 'oneliners') {
      let count = 0;
      for (const sub of DATA.oneliners.subjects) {
        for (const ch of sub.chapters) {
          if (count >= MAX_GROUP_ITEMS) break;
          if (`${sub.title} ${ch.title}`.toLowerCase().includes(trimmed)) {
            count++;
            items.push({
              key: `olch:${sub.id}:${ch.id}`,
              kind: 'oneliner',
              badge: `One-Liners · ${sub.title}`,
              title: ch.title,
              subtitle: `${formatNumber(ch.itemCount)} One-Liners`,
              onPress: () =>
                router.push({
                  pathname: '/study/oneliners/[subjectId]/[chapterId]',
                  params: { subjectId: sub.id, chapterId: ch.id },
                }),
            });
          }
        }
        if (count >= MAX_GROUP_ITEMS) break;
      }
      if (trimmed.length >= 3 && count < MAX_GROUP_ITEMS) {
        const hits = searchOneLinerItems(trimmed, MAX_GROUP_ITEMS - count);
        for (const hit of hits) {
          items.push({
            key: `ol:${hit.subjectId}:${hit.chapterId}:${hit.idx}`,
            kind: 'oneliner',
            badge: `Fact · ${hit.chapterTitle}`,
            title: hit.q,
            subtitle: hit.a,
            onPress: () =>
              router.push({
                pathname: '/study/oneliners/[subjectId]/[chapterId]',
                params: { subjectId: hit.subjectId, chapterId: hit.chapterId },
              }),
          });
        }
      }
    }

    if ((filter === 'all' || filter === 'questions') && trimmed.length >= 3) {
      const hits = searchBankQuestions(trimmed, { excludeEnglish, limit: MAX_GROUP_ITEMS });
      for (const entry of hits) {
        matchedQuestions.push(entry);
        items.push({
          key: `q:${entry.qid}`,
          kind: 'question',
          badge: 'Question',
          title: entry.question.q,
          subtitle: `Ans: ${entry.question.options[entry.question.answer]}`,
          question: entry.question,
          qid: entry.qid,
          onPress: () => {
            startCustomQuiz({
              mode: 'smart',
              label: `Search: ${debouncedQuery.trim()}`,
              questions: [entry.question],
              qids: [entry.qid],
            });
            router.push('/quiz/custom');
          },
        });
      }
    }

    return { items, matchedQuestions };
  }, [debouncedQuery, trimmed, filter, excludeEnglish, router, startCustomQuiz]);

  const practiceMatched = () => {
    if (results.matchedQuestions.length === 0) return;
    startCustomQuiz({
      mode: 'smart',
      label: `Search: ${debouncedQuery.trim()}`,
      questions: results.matchedQuestions.map(e => e.question),
      qids: results.matchedQuestions.map(e => e.qid),
    });
    router.push('/quiz/custom');
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <View style={styles.inputBox}>
          <Ionicons name="search" size={18} color={theme.textMuted} />
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder="Search chapters, RRB NTPC, one-liners, questions…"
            placeholderTextColor={theme.textMuted}
            autoFocus
            returnKeyType="search"
            autoCorrect={false}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={theme.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.filters}>
          {FILTERS.map(f => {
            const active = filter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(f.id)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <FlatList
        data={results.items}
        keyExtractor={item => item.key}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          results.matchedQuestions.length > 1 ? (
            <TouchableOpacity style={styles.practiceBtn} onPress={practiceMatched} activeOpacity={0.85}>
              <Ionicons name="play-circle" size={18} color="#fff" />
              <Text style={styles.practiceBtnText}>
                Practice {results.matchedQuestions.length} Matched Questions
              </Text>
            </TouchableOpacity>
          ) : undefined
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.resultCard} onPress={item.onPress} activeOpacity={0.8}>
            <Text style={styles.badge}>{item.badge}</Text>
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={2}>
              {item.subtitle}
            </Text>
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="search-outline" size={44} color={theme.textMuted} />
            <Text style={styles.emptyTitle}>
              {trimmed.length < 2
                ? 'Type at least 2 characters to search'
                : 'No matching results'}
            </Text>
            <Text style={styles.emptySub}>
              {trimmed.length < 2
                ? 'Try "NTPC", "Polity", "Percentage", or a question keyword (3+ chars for full-question search).'
                : 'Try a shorter or broader keyword across chapters, one-liners, PYQs, or questions.'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  searchWrap: { backgroundColor: t.card, borderBottomWidth: 1, borderBottomColor: t.border, padding: 12 },
  inputBox: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, backgroundColor: t.bg, borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  input: { flex: 1, fontSize: 15, color: t.text, paddingVertical: 2 },
  filters: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 6, marginTop: 10 },
  filterPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: t.elevated, borderWidth: 1, borderColor: t.border },
  filterPillActive: { backgroundColor: t.primarySoft, borderColor: t.primaryBorder },
  filterText: { fontSize: 12, fontWeight: '600' as const, color: t.textSub },
  filterTextActive: { color: t.primary, fontWeight: '700' as const },
  listContent: { padding: 16, paddingBottom: 40 },
  practiceBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.primary, paddingVertical: 12, borderRadius: 12, marginBottom: 12 },
  practiceBtnText: { fontSize: 14, fontWeight: '700' as const, color: '#fff' },
  resultCard: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 14 },
  badge: { fontSize: 11, fontWeight: '700' as const, color: t.primary, marginBottom: 4, textTransform: 'uppercase' as const },
  title: { fontSize: 14, fontWeight: '600' as const, color: t.text, lineHeight: 20 },
  subtitle: { fontSize: 12, color: t.textSub, marginTop: 4, lineHeight: 17 },
  separator: { height: 8 },
  emptyBox: { alignItems: 'center' as const, paddingTop: 48, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text, marginTop: 12, textAlign: 'center' as const },
  emptySub: { fontSize: 13, color: t.textSub, marginTop: 6, textAlign: 'center' as const, lineHeight: 19 },
});
