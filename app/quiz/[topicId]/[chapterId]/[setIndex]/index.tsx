import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { formatTime } from '@/lib/utils';

export default function QuizPlayerScreen() {
  const { topicId, chapterId, setIndex } = useLocalSearchParams<{
    topicId: string; chapterId: string; setIndex: string;
  }>();
  const router = useRouter();

  const {
    currentQuiz,
    answerQuestion,
    finishQuiz,
    recordMistake,
  } = useAppStore();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [showExplanation, setShowExplanation] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timeElapsed, setTimeElapsed] = useState(0);

  useEffect(() => {
    if (!currentQuiz || currentQuiz.topicId !== topicId || currentQuiz.chapterId !== chapterId || currentQuiz.setIndex !== Number(setIndex)) {
      useAppStore.getState().startQuiz(topicId!, chapterId!, Number(setIndex));
    }
  }, [topicId, chapterId, setIndex]);

  useEffect(() => {
    if (!currentQuiz) return;
    const interval = setInterval(() => setTimeElapsed(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, [currentQuiz]);

  if (!currentQuiz) return <ActivityIndicator style={styles.center} size="large" />;

  const question = currentQuiz.questions[currentIndex];
  const progress = ((currentIndex + 1) / currentQuiz.questions.length) * 100;
  const isLast = currentIndex === currentQuiz.questions.length - 1;
  const userAnswer = currentQuiz.answers[currentIndex];
  const isAnswered = userAnswer !== null;

  const handleOptionPress = (optionIndex: number) => {
    if (isAnswered) return;
    setSelectedOption(optionIndex);
    answerQuestion(currentIndex, optionIndex);
    if (optionIndex !== question.answer) {
      recordMistake(`${topicId}-${chapterId}-${setIndex}-${currentIndex}`);
    }
  };

  const handleNext = () => {
    if (!isAnswered) {
      Alert.alert('No answer selected', 'Please select an option before continuing.');
      return;
    }
    setShowExplanation(false);
    setSelectedOption(null);
    if (isLast) {
      const result = finishQuiz({ isDailyQuiz: false, isMock: false });
      router.replace(`/quiz/result?coins=${result.coins}&accuracy=${result.accuracy}`);
    } else {
      setCurrentIndex(i => i + 1);
    }
  };

  const handleSubmit = () => {
    if (!isAnswered) {
      Alert.alert('No answer selected', 'Please select an option before submitting.');
      return;
    }
    Alert.alert('Submit Quiz', 'Are you sure you want to submit?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Submit', onPress: () => {
        const result = finishQuiz({ isDailyQuiz: false, isMock: false });
        router.replace(`/quiz/result?coins=${result.coins}&accuracy=${result.accuracy}`);
      }},
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.progressContainer}>
          <View style={{ ...styles.progressBar, width: `${progress}%` }} />
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.questionCounter}>
            Question {currentIndex + 1} / {currentQuiz.questions.length}
          </Text>
          <Text style={styles.timer}>{formatTime(timeElapsed)}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {question.passage && (
          <View style={styles.passageBox}>
            <Text style={styles.passageLabel}>Passage</Text>
            <Text style={styles.passageText}>{question.passage}</Text>
          </View>
        )}

        <Text style={styles.questionText}>{question.q}</Text>

        <View style={styles.options} key={currentIndex}>
          {question.options.map((opt, i) => (
            <TouchableOpacity
              key={i}
              style={[
                styles.option,
                isAnswered && i === question.answer && styles.optionCorrect,
                isAnswered && i === userAnswer && i !== question.answer && styles.optionWrong,
                selectedOption === i && !isAnswered && styles.optionSelected,
              ]}
              onPress={() => handleOptionPress(i)}
              disabled={isAnswered}
            >
              <View style={[
                styles.optionMarker,
                isAnswered && i === question.answer && styles.markerCorrect,
                isAnswered && i === userAnswer && i !== question.answer && styles.markerWrong,
              ]}>
                {isAnswered && i === question.answer && <Ionicons name="checkmark" size={16} color="#fff" />}
                {isAnswered && i === userAnswer && i !== question.answer && <Ionicons name="close" size={16} color="#fff" />}
              </View>
              <Text style={[
                styles.optionText,
                isAnswered && i === question.answer && styles.optionTextCorrect,
                isAnswered && i === userAnswer && i !== question.answer && styles.optionTextWrong,
              ]}>
                {String.fromCharCode(65 + i)}. {opt}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {isAnswered && (
          <View style={styles.explanationBox}>
            <View style={styles.explanationHeader}>
              <Ionicons name="information-circle" size={18} color="#2563eb" />
              <Text style={styles.explanationTitle}>Explanation</Text>
            </View>
            <Text style={styles.explanationText}>{question.explain}</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        {!isLast ? (
          <TouchableOpacity style={styles.nextBtn} onPress={handleNext}>
            <Text style={styles.nextBtnText}>Next</Text>
            <Ionicons name="chevron-forward" size={20} color="#fff" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
            <Text style={styles.submitBtnText}>Submit Quiz</Text>
            <Ionicons name="checkmark-circle" size={20} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  progressContainer: { height: 4, backgroundColor: '#e5e7eb', borderRadius: 2, overflow: 'hidden', marginBottom: 12 },
  progressBar: { height: '100%', backgroundColor: '#2563eb' },
  headerInfo: { flexDirection: 'row', justifyContent: 'space-between' },
  questionCounter: { fontSize: 14, fontWeight: '600', color: '#111827' },
  timer: { fontSize: 14, fontWeight: '600', color: '#2563eb', fontFamily: 'monospace' },
  content: { padding: 16, paddingBottom: 100 },
  passageBox: { backgroundColor: '#eff6ff', borderRadius: 8, padding: 12, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: '#2563eb' },
  passageLabel: { fontSize: 12, fontWeight: '600', color: '#2563eb', marginBottom: 4 },
  passageText: { fontSize: 14, color: '#1e40af', lineHeight: 21 },
  questionText: { fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 16, lineHeight: 24 },
  options: { gap: 10 },
  option: { flexDirection: 'row', alignItems: 'flex-start', padding: 14, backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb' },
  optionCorrect: { borderColor: '#059669', backgroundColor: '#f0fdf4' },
  optionWrong: { borderColor: '#ef4444', backgroundColor: '#fef2f2' },
  optionSelected: { borderColor: '#2563eb' },
  optionMarker: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#d1d5db', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0 },
  markerCorrect: { backgroundColor: '#059669', borderColor: '#059669' },
  markerWrong: { backgroundColor: '#ef4444', borderColor: '#ef4444' },
  optionText: { fontSize: 15, color: '#111827', flex: 1, marginTop: 2 },
  optionTextCorrect: { color: '#059669', fontWeight: '600' },
  optionTextWrong: { color: '#ef4444' },
  explanationBox: { marginTop: 16, padding: 14, backgroundColor: '#fef3c7', borderRadius: 10, borderWidth: 1, borderColor: '#fcd34d' },
  explanationHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  explanationTitle: { fontSize: 14, fontWeight: '700', color: '#92400e' },
  explanationText: { fontSize: 14, color: '#78350f', lineHeight: 21 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb', flexDirection: 'row', justifyContent: 'center' },
  nextBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#2563eb', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  nextBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  submitBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#059669', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  submitBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});