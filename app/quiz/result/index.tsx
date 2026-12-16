import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { formatNumber, formatTime } from '@/lib/utils';

export default function QuizResultScreen() {
  const { coins: navCoins, accuracy: navAccuracy } = useLocalSearchParams<{ coins: string; accuracy: string }>();
  const router = useRouter();
  const { coins, streak } = useAppStore();

  const earnedCoins = Number(navCoins) || 0;
  const accuracy = Number(navAccuracy) || 0;

  const getAccuracyColor = (acc: number) => {
    if (acc >= 80) return '#059669';
    if (acc >= 50) return '#d97706';
    return '#ef4444';
  };

  const getAccuracyLabel = (acc: number) => {
    if (acc >= 90) return 'Excellent!';
    if (acc >= 80) return 'Great!';
    if (acc >= 60) return 'Good';
    if (acc >= 40) return 'Fair';
    return 'Needs Work';
  };

  const accuracyColor = getAccuracyColor(accuracy);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Ionicons
          name={accuracy >= 80 ? 'trophy' : accuracy >= 60 ? 'thumbs-up' : 'refresh'}
          size={64}
          color={accuracyColor}
        />
        <Text style={styles.resultTitle}>
          {accuracy >= 80 ? 'Well Done!' : accuracy >= 60 ? 'Good Job!' : 'Keep Practicing!'}
        </Text>
        <Text style={styles.resultSub}>{getAccuracyLabel(accuracy)}</Text>
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { color: accuracyColor }]}>{accuracy}%</Text>
          <Text style={styles.statLabel}>Accuracy</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>+{earnedCoins}</Text>
          <Text style={styles.statLabel}>Coins Earned</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{formatNumber(coins)}</Text>
          <Text style={styles.statLabel}>Total Coins</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>🔥 {streak}</Text>
          <Text style={styles.statLabel}>Streak</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.continueBtn} onPress={() => router.back()}>
        <Text style={styles.continueBtnText}>Continue</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.homeBtn} onPress={() => router.replace('/(tabs)/home')}>
        <Text style={styles.homeBtnText}>Back to Home</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, padding: 24, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 32 },
  resultTitle: { fontSize: 28, fontWeight: '700', color: '#111827', marginTop: 16 },
  resultSub: { fontSize: 16, color: '#6b7280', marginTop: 4 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 32, gap: 12 },
  statCard: { width: '48%', backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  statValue: { fontSize: 28, fontWeight: '700', color: '#111827' },
  statLabel: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  continueBtn: { backgroundColor: '#2563eb', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginBottom: 12 },
  continueBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  homeBtn: { backgroundColor: '#f3f4f6', paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  homeBtnText: { fontSize: 16, fontWeight: '600', color: '#374151' },
});