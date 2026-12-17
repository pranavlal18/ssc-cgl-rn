import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { DATA, Topic, getTopicQuestionCount } from '../../lib/data';
import { formatNumber } from '../../lib/utils';

export default function MarathonScreen() {
  const router = useRouter();
  const language = useAppStore(s => s.language);
  const startMarathonQuiz = useAppStore(s => s.startMarathonQuiz);

  const start = (topicId: string | null) => {
    const ok = startMarathonQuiz(topicId);
    if (!ok) {
      Alert.alert('Could not start', 'No questions are available for this marathon.');
      return;
    }
    router.push('/quiz/marathon');
  };

  const renderTopic = ({ item }: { item: Topic }) => {
    const totalQuestions = getTopicQuestionCount(item);
    const name = language === 'hi' && item.nameHi ? item.nameHi : item.name;
    return (
      <TouchableOpacity style={styles.card} onPress={() => start(item.id)} activeOpacity={0.8}>
        <View style={styles.cardLeft}>
          <Ionicons name="timer" size={24} color="#059669" />
        </View>
        <View style={styles.cardCenter}>
          <Text style={styles.cardTitle}>{name}</Text>
          <Text style={styles.cardSub}>
            {formatNumber(totalQuestions)} Questions · 5 min Marathon
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
      </TouchableOpacity>
    );
  };

  return (
    <FlatList
      data={DATA.bank.topics}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View>
          <View style={styles.infoCard}>
            <View style={styles.infoHeader}>
              <Ionicons name="flash" size={20} color="#b45309" />
              <Text style={styles.infoTitle}>5-Minute Marathon</Text>
            </View>
            <Text style={styles.infoDesc}>
              Answer as many of the 60 questions as you can before the timer runs out. +10 coins per correct answer, −3 per wrong answer, plus streak and accuracy bonuses. Auto-submits when time is up.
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
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={<Text style={styles.empty}>No topics</Text>}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  infoCard: { backgroundColor: '#fffbeb', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#fde68a', marginBottom: 14 },
  infoHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  infoTitle: { fontSize: 15, fontWeight: '700', color: '#92400e' },
  infoDesc: { fontSize: 13, color: '#78350f', lineHeight: 19 },
  allTopicsCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#059669', borderRadius: 14, padding: 16, marginBottom: 20 },
  allTopicsIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  allTopicsTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  allTopicsSub: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 10 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardLeft: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#ecfdf5', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  cardCenter: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  cardSub: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  separator: { height: 8 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
});
