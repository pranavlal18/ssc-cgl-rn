import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useAppStore } from '@/store/useAppStore';
import { formatNumber } from '@/lib/utils';

export default function SettingsScreen() {
  const darkMode = useAppStore(s => s.darkMode);
  const toggleDarkMode = useAppStore(s => s.toggleDarkMode);
  const language = useAppStore(s => s.language);
  const setLanguage = useAppStore(s => s.setLanguage);
  const streak = useAppStore(s => s.streak);
  const coins = useAppStore(s => s.coins);
  const bookmarks = useAppStore(s => s.bookmarks);
  const mistakes = useAppStore(s => s.mistakes);
  const resetAllProgress = useAppStore(s => s.resetAllProgress);
  const router = useRouter();

  const appVersion = Constants.expoConfig?.version ?? '1.1.0';
  const updatesEnabled = Updates.isEnabled;
  const updateId = Updates.updateId;

  const [checking, setChecking] = useState(false);
  const [updateDownloaded, setUpdateDownloaded] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);

  const checkForUpdates = async () => {
    if (!Updates.isEnabled) return;
    setChecking(true);
    setUpdateDownloaded(false);
    setUpdateMessage('Checking for updates…');
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) {
        setUpdateMessage('You are on the latest version.');
        return;
      }
      setUpdateMessage('Downloading update…');
      const fetched = await Updates.fetchUpdateAsync();
      if (fetched.isNew) {
        setUpdateDownloaded(true);
        setUpdateMessage('Update downloaded. Restart the app to apply it.');
      } else {
        setUpdateMessage('You are on the latest version.');
      }
    } catch (e: any) {
      setUpdateMessage(
        e?.message
          ? `Update check failed: ${e.message}`
          : 'Update check failed. Check your internet connection and try again.'
      );
    } finally {
      setChecking(false);
    }
  };

  const restartToApply = async () => {
    try {
      await Updates.reloadAsync();
    } catch (e: any) {
      Alert.alert(
        'Restart failed',
        e?.message ?? 'Close the app completely and open it again to apply the update.'
      );
    }
  };

  const confirmReset = () => {
    Alert.alert(
      'Clear All Progress?',
      'This removes your bookmarks, mistakes, completed sets, coins, streak and daily quiz status. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Everything',
          style: 'destructive',
          onPress: () => {
            resetAllProgress();
            Alert.alert('Progress cleared', 'All local progress has been removed.');
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.settingRow}>
          <View style={styles.settingLeft}>
            <Ionicons name={darkMode ? 'moon' : 'sunny'} size={22} color="#2563eb" />
            <Text style={styles.settingLabel}>Dark Mode</Text>
          </View>
          <Switch
            value={darkMode}
            onValueChange={toggleDarkMode}
            thumbColor="#2563eb"
            trackColor={{ false: '#e5e7eb', true: '#bfdbfe' }}
          />
        </View>
        <View style={[styles.settingRow, styles.settingRowNext]}>
          <View style={styles.settingLeft}>
            <Ionicons name="language" size={22} color="#2563eb" />
            <Text style={styles.settingLabel}>Language</Text>
          </View>
          <View style={styles.langOptions}>
            <TouchableOpacity
              style={[styles.langPill, language === 'en' && styles.langPillActive]}
              onPress={() => setLanguage('en')}
            >
              <Text style={[styles.langText, language === 'en' && styles.langTextActive]}>English</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.langPill, language === 'hi' && styles.langPillActive]}
              onPress={() => setLanguage('hi')}
            >
              <Text style={[styles.langText, language === 'hi' && styles.langTextActive]}>हिंदी</Text>
            </TouchableOpacity>
          </View>
        </View>
        <Text style={styles.helperText}>
          Language switches topic and chapter names to Hindi where a Hindi translation is available in the question bank.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Statistics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Streak</Text>
            <Text style={styles.statValue}>🔥 {streak}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Coins</Text>
            <Text style={styles.statValue}>🪙 {formatNumber(coins)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Bookmarks</Text>
            <Text style={styles.statValue}>{bookmarks.length}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Mistakes</Text>
            <Text style={styles.statValue}>{Object.keys(mistakes).length}</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Data Management</Text>
        <TouchableOpacity style={styles.dangerBtn} onPress={confirmReset} activeOpacity={0.8}>
          <Ionicons name="trash" size={20} color="#dc2626" />
          <Text style={styles.dangerBtnText}>Clear All Progress</Text>
        </TouchableOpacity>
        <Text style={styles.helperText}>
          Clears bookmarks, mistakes, completed sets, coins, streak and the daily quiz record. Your preferences stay as they are.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>App Updates</Text>
        <View style={styles.updateCard}>
          <View style={styles.updateRow}>
            <Text style={styles.updateLabel}>App version</Text>
            <Text style={styles.updateValue}>{appVersion}</Text>
          </View>
          <View style={[styles.updateRow, styles.updateRowNext]}>
            <Text style={styles.updateLabel}>Update</Text>
            <Text style={styles.updateValue} numberOfLines={1}>
              {updateId ? updateId.slice(0, 8) : 'Built-in'}
            </Text>
          </View>
          {updateMessage ? (
            <Text style={[styles.updateMessage, updateDownloaded && styles.updateMessageSuccess]}>
              {updateMessage}
            </Text>
          ) : null}
          {updateDownloaded ? (
            <TouchableOpacity style={styles.updateBtn} onPress={restartToApply} activeOpacity={0.8}>
              <Ionicons name="refresh" size={18} color="#fff" />
              <Text style={styles.updateBtnText}>Restart to Apply</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.updateBtn, (checking || !updatesEnabled) && styles.updateBtnDisabled]}
              onPress={checkForUpdates}
              disabled={checking || !updatesEnabled}
              activeOpacity={0.8}
            >
              <Ionicons name="cloud-download" size={18} color="#fff" />
              <Text style={styles.updateBtnText}>
                {checking ? 'Checking…' : 'Check for Updates'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.helperText}>
          {updatesEnabled
            ? 'Updates download in the background and apply on the next restart. Use Wi-Fi — each update can be about 20 MB.'
            : 'Over-the-air updates are not available in this build (Expo Go or a development build). Install the production APK to receive updates.'}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <TouchableOpacity style={styles.settingRow} onPress={() => router.push('/about')}>
          <View style={styles.settingLeft}>
            <Ionicons name="information-circle" size={22} color="#2563eb" />
            <Text style={styles.settingLabel}>About & App Version</Text>
          </View>
          <Text style={styles.settingValue}>{appVersion}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.settingRow, styles.settingRowNext]} onPress={() => router.push('/about')}>
          <View style={styles.settingLeft}>
            <Ionicons name="document-text" size={22} color="#2563eb" />
            <Text style={styles.settingLabel}>Quiz & Coin Rules</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#9ca3af" />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 48 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 10 },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  settingRowNext: { marginTop: 8 },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  settingLabel: { fontSize: 15, fontWeight: '600', color: '#111827' },
  settingValue: { fontSize: 14, fontWeight: '600', color: '#6b7280' },
  langOptions: { flexDirection: 'row', gap: 6 },
  langPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb' },
  langPillActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  langText: { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  langTextActive: { color: '#fff' },
  helperText: { fontSize: 12, color: '#6b7280', lineHeight: 17, marginTop: 8, paddingHorizontal: 2 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  statCard: { width: '48%', flexGrow: 1, backgroundColor: '#fff', borderRadius: 14, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  statLabel: { fontSize: 12, color: '#6b7280' },
  statValue: { fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 4 },
  dangerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#fef2f2', paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: '#fecaca' },
  dangerBtnText: { fontSize: 15, fontWeight: '700', color: '#dc2626' },
  updateCard: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', padding: 15 },
  updateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  updateRowNext: { marginTop: 8 },
  updateLabel: { fontSize: 14, color: '#6b7280' },
  updateValue: { fontSize: 14, fontWeight: '600', color: '#111827', maxWidth: '60%' },
  updateMessage: { fontSize: 13, color: '#b45309', marginTop: 12, lineHeight: 18 },
  updateMessageSuccess: { color: '#059669' },
  updateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2563eb', paddingVertical: 12, borderRadius: 10, marginTop: 14 },
  updateBtnDisabled: { backgroundColor: '#93c5fd' },
  updateBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
