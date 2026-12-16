import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '@/store/useAppStore';
import { formatNumber } from '@/lib/utils';

export default function SettingsScreen() {
  const { darkMode, toggleDarkMode, language, setLanguage, streak, coins, bookmarks, mistakes } = useAppStore();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Appearance</Text>
        <TouchableOpacity style={styles.settingRow} onPress={toggleDarkMode}>
          <View style={styles.settingLeft}>
            <Ionicons name={darkMode ? 'moon' : 'sunny'} size={24} color="#2563eb" />
            <Text style={styles.settingLabel}>Dark Mode</Text>
          </View>
          <Switch value={darkMode} onValueChange={toggleDarkMode} thumbColor="#2563eb" trackColor={{ false: '#e5e7eb', true: '#bfdbfe' }} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingRow} onPress={() => setLanguage(language === 'en' ? 'hi' : 'en')}>
          <View style={styles.settingLeft}>
            <Ionicons name="language" size={24} color="#2563eb" />
            <Text style={styles.settingLabel}>Language</Text>
          </View>
          <Text style={[styles.settingValue, { color: language === 'en' ? '#2563eb' : '#6b7280' }]}>English</Text>
          <Text style={[styles.settingValue, { color: language === 'hi' ? '#2563eb' : '#6b7280' }]}>हिंदी</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Statistics</Text>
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
        <TouchableOpacity style={styles.dangerBtn} onPress={() => {
          if (confirm('Clear all progress? This cannot be undone.')) {
            require('@/lib/storage').mmkv.clearAll();
          }
        }}>
          <Ionicons name="trash" size={20} color="#ef4444" />
          <Text style={styles.dangerBtnText}>Clear All Progress</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <TouchableOpacity style={styles.settingRow}>
          <View style={styles.settingLeft}>
            <Ionicons name="information-circle" size={24} color="#2563eb" />
            <Text style={styles.settingLabel}>App Version</Text>
          </View>
          <Text style={styles.settingValue}>1.0.0</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingRow}>
          <View style={styles.settingLeft}>
            <Ionicons name="document-text" size={24} color="#2563eb" />
            <Text style={styles.settingLabel}>Quiz Rules</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingRow}>
          <View style={styles.settingLeft}>
            <Ionicons name="heart" size={24} color="#ef4444" />
            <Text style={styles.settingLabel}>Support Us</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#9ca3af" />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 100 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 12 },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingLabel: { fontSize: 16, fontWeight: '500', color: '#111827' },
  settingValue: { fontSize: 16, fontWeight: '500', color: '#6b7280', marginRight: 12 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  statCard: { width: '48%', backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  statLabel: { fontSize: 13, color: '#6b7280' },
  statValue: { fontSize: 24, fontWeight: '700', color: '#111827', marginTop: 4 },
  dangerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#fef2f2', paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: '#fecaca' },
  dangerBtnText: { fontSize: 16, fontWeight: '600', color: '#ef4444' },
});