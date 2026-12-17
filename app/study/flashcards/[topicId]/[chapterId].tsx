import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { getChapter } from '@/lib/data';
import { param, shuffle } from '@/lib/utils';

export default function FlashcardPlayerScreen() {
  const params = useLocalSearchParams<{ topicId?: string; chapterId?: string }>();
  const topicId = param(params.topicId);
  const chapterId = param(params.chapterId);
  const chapter = getChapter(topicId, chapterId);

  const total = chapter?.questions.length ?? 0;
  const [order, setOrder] = useState<number[]>(() =>
    Array.from({ length: total }, (_, i) => i)
  );
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const safeOrder =
    order.length === total ? order : Array.from({ length: total }, (_, i) => i);

  if (!chapter || total === 0) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Flashcards' }} />
        <View style={styles.center}>
          <Ionicons name="layers-outline" size={56} color="#9ca3af" />
          <Text style={styles.error}>No flashcards in this chapter</Text>
        </View>
      </View>
    );
  }

  const safeIdx = Math.min(index, total - 1);
  const question = chapter.questions[safeOrder[safeIdx]];
  const isFront = !revealed;

  const goTo = (nextIdx: number) => {
    setIndex(Math.max(0, Math.min(total - 1, nextIdx)));
    setRevealed(false);
  };

  const reshuffle = () => {
    setOrder(shuffle(Array.from({ length: total }, (_, i) => i)));
    setIndex(0);
    setRevealed(false);
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: chapter.name }} />

      <View style={styles.topBar}>
        <Text style={styles.progressText}>
          Card {safeIdx + 1} of {total}
        </Text>
        <TouchableOpacity style={styles.shuffleBtn} onPress={reshuffle}>
          <Ionicons name="shuffle" size={15} color="#2563eb" />
          <Text style={styles.shuffleText}>Shuffle</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.cardWrap}>
        <TouchableOpacity
          activeOpacity={0.92}
          style={[styles.card, isFront ? styles.cardFront : styles.cardBack]}
          onPress={() => setRevealed(v => !v)}
        >
          <Text style={[styles.cardLabel, !isFront && styles.cardLabelBack]}>
            {isFront ? 'QUESTION' : 'ANSWER'}
          </Text>

          {isFront ? (
            <>
              <Text style={styles.questionText}>{question.q}</Text>
              {question.passage ? (
                <View style={styles.passageBox}>
                  <Text style={styles.passageLabel}>Passage</Text>
                  <Text style={styles.passageText} numberOfLines={8}>
                    {question.passage}
                  </Text>
                </View>
              ) : null}
              <View style={styles.revealHint}>
                <Ionicons name="eye-outline" size={16} color="#6b7280" />
                <Text style={styles.revealHintText}>Tap the card to reveal the answer</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.questionSmall}>{question.q}</Text>
              <View style={styles.answerBox}>
                <Ionicons name="checkmark-circle" size={20} color="#059669" />
                <Text style={styles.answerText}>{question.options[question.answer]}</Text>
              </View>
              <View style={styles.optionsList}>
                {question.options.map((opt, i) => {
                  const isCorrect = i === question.answer;
                  return (
                    <Text
                      key={i}
                      style={[styles.optionLine, isCorrect && styles.optionLineCorrect]}
                    >
                      {String.fromCharCode(65 + i)}. {opt}
                      {isCorrect ? '  ✓' : ''}
                    </Text>
                  );
                })}
              </View>
              {question.explain ? (
                <View style={styles.explainBox}>
                  <Text style={styles.explainLabel}>Explanation</Text>
                  <Text style={styles.explainText}>{question.explain}</Text>
                </View>
              ) : null}
              <Text style={styles.tapHint}>Tap to flip back</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.navBtn, safeIdx === 0 && styles.navBtnDisabled]}
          onPress={() => goTo(safeIdx - 1)}
          disabled={safeIdx === 0}
        >
          <Ionicons name="chevron-back" size={20} color={safeIdx === 0 ? '#9ca3af' : '#374151'} />
          <Text style={[styles.navBtnText, safeIdx === 0 && styles.navBtnTextDisabled]}>Prev</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.revealBtn} onPress={() => setRevealed(v => !v)}>
          <Ionicons name={revealed ? 'eye-off-outline' : 'eye-outline'} size={18} color="#fff" />
          <Text style={styles.revealBtnText}>{revealed ? 'Hide Answer' : 'Reveal Answer'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navBtn, safeIdx === total - 1 && styles.navBtnDisabled]}
          onPress={() => goTo(safeIdx + 1)}
          disabled={safeIdx === total - 1}
        >
          <Text style={[styles.navBtnText, safeIdx === total - 1 && styles.navBtnTextDisabled]}>Next</Text>
          <Ionicons name="chevron-forward" size={20} color={safeIdx === total - 1 ? '#9ca3af' : '#374151'} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  error: { fontSize: 16, fontWeight: '600', color: '#6b7280', marginTop: 12 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  progressText: { fontSize: 13, fontWeight: '700', color: '#6b7280' },
  shuffleBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 },
  shuffleText: { fontSize: 12, fontWeight: '600', color: '#2563eb' },
  cardWrap: { padding: 16, paddingBottom: 110, flexGrow: 1 },
  card: { borderRadius: 20, padding: 20, borderWidth: 1, minHeight: 360 },
  cardFront: { backgroundColor: '#fff', borderColor: '#e5e7eb' },
  cardBack: { backgroundColor: '#fff', borderColor: '#a7f3d0' },
  cardLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: '#9ca3af', marginBottom: 12 },
  cardLabelBack: { color: '#059669' },
  questionText: { fontSize: 19, fontWeight: '700', color: '#111827', lineHeight: 28 },
  questionSmall: { fontSize: 14, fontWeight: '600', color: '#6b7280', lineHeight: 21, marginBottom: 12 },
  passageBox: { backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, marginTop: 14 },
  passageLabel: { fontSize: 11, fontWeight: '700', color: '#2563eb', marginBottom: 4 },
  passageText: { fontSize: 13, color: '#4b5563', lineHeight: 19 },
  revealHint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 28, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  revealHintText: { fontSize: 13, color: '#6b7280' },
  answerBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#ecfdf5', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#a7f3d0' },
  answerText: { flex: 1, fontSize: 16, fontWeight: '700', color: '#065f46', lineHeight: 23 },
  optionsList: { marginTop: 12, gap: 4 },
  optionLine: { fontSize: 13, color: '#6b7280', lineHeight: 19 },
  optionLineCorrect: { color: '#065f46', fontWeight: '600' },
  explainBox: { marginTop: 14, backgroundColor: '#fffbeb', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#fde68a' },
  explainLabel: { fontSize: 11, fontWeight: '700', color: '#92400e', marginBottom: 4 },
  explainText: { fontSize: 13, color: '#78350f', lineHeight: 20 },
  tapHint: { fontSize: 11, color: '#9ca3af', textAlign: 'center', marginTop: 16 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, paddingBottom: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  navBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 10, backgroundColor: '#f3f4f6' },
  navBtnDisabled: { opacity: 0.5 },
  navBtnText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  navBtnTextDisabled: { color: '#9ca3af' },
  revealBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#2563eb', paddingVertical: 13, borderRadius: 10 },
  revealBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
