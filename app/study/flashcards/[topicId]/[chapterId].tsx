import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { getChapter } from '@/lib/data';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { param, shuffle } from '@/lib/utils';

export default function FlashcardPlayerScreen() {
  const params = useLocalSearchParams<{ topicId?: string; chapterId?: string }>();
  const topicId = param(params.topicId);
  const chapterId = param(params.chapterId);
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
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
          <Ionicons name="layers-outline" size={56} color={theme.textMuted} />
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
          <Ionicons name="shuffle" size={15} color={theme.primary} />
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
                <Ionicons name="eye-outline" size={16} color={theme.textSub} />
                <Text style={styles.revealHintText}>Tap the card to reveal the answer</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.questionSmall}>{question.q}</Text>
              <View style={styles.answerBox}>
                <Ionicons name="checkmark-circle" size={20} color={theme.success} />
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
          <Ionicons name="chevron-back" size={20} color={safeIdx === 0 ? theme.textMuted : theme.textSub} />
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
          <Ionicons name="chevron-forward" size={20} color={safeIdx === total - 1 ? theme.textMuted : theme.textSub} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  center: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, padding: 32 },
  error: { fontSize: 16, fontWeight: '600' as const, color: t.textSub, marginTop: 12 },
  topBar: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  progressText: { fontSize: 13, fontWeight: '700' as const, color: t.textSub },
  shuffleBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, backgroundColor: t.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 },
  shuffleText: { fontSize: 12, fontWeight: '600' as const, color: t.primary },
  cardWrap: { padding: 16, paddingBottom: 110, flexGrow: 1 },
  card: { borderRadius: 20, padding: 20, borderWidth: 1, minHeight: 360 },
  cardFront: { backgroundColor: t.card, borderColor: t.border },
  cardBack: { backgroundColor: t.card, borderColor: t.successBorder },
  cardLabel: { fontSize: 11, fontWeight: '800' as const, letterSpacing: 1, color: t.textMuted, marginBottom: 12 },
  cardLabelBack: { color: t.success },
  questionText: { fontSize: 19, fontWeight: '700' as const, color: t.text, lineHeight: 28 },
  questionSmall: { fontSize: 14, fontWeight: '600' as const, color: t.textSub, lineHeight: 21, marginBottom: 12 },
  passageBox: { backgroundColor: t.cardAlt, borderRadius: 10, padding: 12, marginTop: 14 },
  passageLabel: { fontSize: 11, fontWeight: '700' as const, color: t.primary, marginBottom: 4 },
  passageText: { fontSize: 13, color: t.textSub, lineHeight: 19 },
  revealHint: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, marginTop: 28, paddingTop: 16, borderTopWidth: 1, borderTopColor: t.borderSubtle },
  revealHintText: { fontSize: 13, color: t.textSub },
  answerBox: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: 8, backgroundColor: t.successSoft, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: t.successBorder },
  answerText: { flex: 1, fontSize: 16, fontWeight: '700' as const, color: t.success, lineHeight: 23 },
  optionsList: { marginTop: 12, gap: 4 },
  optionLine: { fontSize: 13, color: t.textSub, lineHeight: 19 },
  optionLineCorrect: { color: t.success, fontWeight: '600' as const },
  explainBox: { marginTop: 14, backgroundColor: t.warningSoft, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: t.warningBorder },
  explainLabel: { fontSize: 11, fontWeight: '700' as const, color: t.warning, marginBottom: 4 },
  explainText: { fontSize: 13, color: t.text, lineHeight: 20 },
  tapHint: { fontSize: 11, color: t.textMuted, textAlign: 'center' as const, marginTop: 16 },
  bottomBar: { position: 'absolute' as const, bottom: 0, left: 0, right: 0, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, padding: 12, paddingBottom: 16, backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.border },
  navBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 2, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 10, backgroundColor: t.elevated },
  navBtnDisabled: { opacity: 0.5 },
  navBtnText: { fontSize: 14, fontWeight: '600' as const, color: t.text },
  navBtnTextDisabled: { color: t.textMuted },
  revealBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primary, paddingVertical: 13, borderRadius: 10 },
  revealBtnText: { fontSize: 14, fontWeight: '700' as const, color: '#fff' },
});
