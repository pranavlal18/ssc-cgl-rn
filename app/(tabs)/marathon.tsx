import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../lib/theme';
import { DATA, Topic, getTopicQuestionCount } from '../../lib/data';
import { formatNumber } from '../../lib/utils';

export default function MarathonScreen() {
  const router = useRouter();
  const startMarathonQuiz = useAppStore(s => s.startMarathonQuiz);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const visibleTopics = React.useMemo(
    () =>
      activeExam === 'rrb_ntpc_sm'
        ? DATA.bank.topics.filter(t => t.id !== 'english')
        : DATA.bank.topics,
    [activeExam]
  );

  const start = React.useCallback((topicId: string | null) => {
    const ok = startMarathonQuiz(topicId);
    if (!ok) {
      Alert.alert('Could not start', 'No questions are available for this marathon.');
      return;
    }
    router.push('/quiz/marathon');
  }, [startMarathonQuiz, router]);

  const renderTopic = React.useCallback(({ item }: { item: Topic }) => {
    const totalQuestions = getTopicQuestionCount(item);
    return (
      <TouchableOpacity style={styles.card} onPress={() => start(item.id)} activeOpacity={0.8}>
        <View style={styles.cardLeft}>
          <Ionicons name="timer" size={24} color={theme.success} />
        </View>
        <View style={styles.cardCenter}>
          <Text style={styles.cardTitle}>{item.name}</Text>
          <Text style={styles.cardSub}>
            {formatNumber(totalQuestions)} Questions · 5 min Marathon
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
      </TouchableOpacity>
    );
  }, [styles, theme.success, theme.textMuted, start]);

  const renderSeparator = React.useCallback(() => <View style={styles.separator} />, [styles.separator]);

  return (
    <FlatList
      style={styles.list}
      data={visibleTopics}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View>
          <View style={styles.infoCard}>
            <View style={styles.infoHeader}>
              <Ionicons name="flash" size={20} color={theme.warning} />
              <Text style={styles.infoTitle}>5-Minute Marathon</Text>
            </View>
            <Text style={styles.infoDesc}>
              Answer as many of the 60 questions as you can before the timer runs out. +10 points per correct answer, −3 per wrong answer, plus streak and accuracy bonuses. Auto-submits when time is up.
            </Text>
          </View>

          <TouchableOpacity style={styles.allTopicsCard} onPress={() => start(null)} activeOpacity={0.85}>
            <View style={styles.allTopicsIcon}>
              <Ionicons name="shuffle" size={24} color="#fff" />
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.allTopicsTitle}>All Topics Mix</Text>
              <Text style={styles.allTopicsSub}>60 random questions from the whole bank</Text>
            </View>
            <Ionicons name="play-circle" size={30} color="#fff" />
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Or pick a topic</Text>
        </View>
      }
      renderItem={renderTopic}
      ItemSeparatorComponent={renderSeparator}
      ListEmptyComponent={<Text style={styles.empty}>No topics</Text>}
    />
  );
}

const createStyles = (t: AppTheme) => ({
  list: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  infoCard: { backgroundColor: t.warningSoft, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: t.warningBorder, marginBottom: 14 },
  infoHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, marginBottom: 6 },
  infoTitle: { fontSize: 15, fontWeight: '700' as const, color: t.warning },
  infoDesc: { fontSize: 13, color: t.warning, lineHeight: 19 },
  allTopicsCard: { flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: t.success, borderRadius: 14, padding: 16, marginBottom: 20 },
  allTopicsIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  allTopicsTitle: { fontSize: 16, fontWeight: '700' as const, color: '#fff' },
  allTopicsSub: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  card: { flexDirection: 'row' as const, alignItems: 'center' as const, padding: 14, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  cardLeft: { width: 40, height: 40, borderRadius: 10, backgroundColor: t.successSoft, alignItems: 'center' as const, justifyContent: 'center' as const, marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  cardSub: { fontSize: 12, color: t.textSub, marginTop: 2 },
  separator: { height: 8 },
  empty: { textAlign: 'center' as const, marginTop: 40, color: t.textMuted },
});
