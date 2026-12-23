import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  Share,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { FontScaleMode, useAppStore } from '@/store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';
import { mmkv } from '@/lib/storage';
import { syncDailyReminder } from '@/lib/notifications';
import {
  backupFileName,
  buildBackupEnvelope,
  parseBackup,
  previewBackup,
  type BackupPreview,
} from '@/lib/progressBackup';
import { formatNumber } from '@/lib/utils';
import contentManifest from '../../assets/data/sscmock.manifest.json';

const PREVIOUS_SNAPSHOT_KEY = 'progress_backup_previous_v1';
const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export default function SettingsScreen() {
  const darkMode = useAppStore(s => s.darkMode);
  const toggleDarkMode = useAppStore(s => s.toggleDarkMode);
  const fontScale = useAppStore(s => s.fontScale);
  const setFontScale = useAppStore(s => s.setFontScale);
  const shuffleQuestions = useAppStore(s => s.shuffleQuestions);
  const toggleShuffleQuestions = useAppStore(s => s.toggleShuffleQuestions);
  const shuffleOptions = useAppStore(s => s.shuffleOptions);
  const toggleShuffleOptions = useAppStore(s => s.toggleShuffleOptions);
  const streak = useAppStore(s => s.streak);
  const points = useAppStore(s => s.points);
  const bookmarks = useAppStore(s => s.bookmarks);
  const mistakes = useAppStore(s => s.mistakes);
  const resetAllProgress = useAppStore(s => s.resetAllProgress);
  const exportProgressJson = useAppStore(s => s.exportProgressJson);
  const importProgressJson = useAppStore(s => s.importProgressJson);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const [restoreOpen, setRestoreOpen] = useState(false);
  const [backupText, setBackupText] = useState('');
  const [pending, setPending] = useState<{
    raw: string;
    source: string;
    preview: BackupPreview;
    warnings: string[];
  } | null>(null);

  const appVersion = Constants.expoConfig?.version ?? '1.2.0';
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

  const currentBackupJson = () => {
    const legacy = JSON.parse(exportProgressJson());
    return buildBackupEnvelope(legacy.data ?? legacy, {
      appVersion,
      contentRelease: contentManifest.contentRelease,
      schemaVersion: contentManifest.schemaVersion,
    });
  };

  const exportBackup = async () => {
    try {
      const json = currentBackupJson();
      if (json.length > MAX_BACKUP_BYTES) {
        Alert.alert('Backup too large', 'Your progress is too large for a JSON backup (max 5 MB).');
        return;
      }
      await Share.share({
        title: 'SSC Mock Progress Backup',
        message: json,
      });
    } catch (e: any) {
      Alert.alert('Export failed', e?.message ?? 'Could not share backup JSON.');
    }
  };

  const exportBackupFile = async () => {
    try {
      const json = currentBackupJson();
      if (json.length > MAX_BACKUP_BYTES) {
        Alert.alert('Backup too large', 'Your progress is too large for a JSON backup (max 5 MB).');
        return;
      }
      const file = new File(Paths.cache, backupFileName());
      if (file.exists) file.delete();
      file.create();
      await file.write(json);
      if (!(await Sharing.isAvailableAsync())) {
        await Share.share({ title: 'SSC Mock Progress Backup', message: json });
        return;
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Save progress backup',
        UTI: 'public.json',
      });
    } catch (e: any) {
      Alert.alert('Export failed', e?.message ?? 'Could not create the backup file.');
    }
  };

  const stageRestore = (raw: string, source: string) => {
    const parsed = parseBackup(raw, {
      schemaVersion: contentManifest.schemaVersion,
      contentRelease: contentManifest.contentRelease,
    });
    if (!parsed.ok) {
      Alert.alert('Cannot use this backup', parsed.error);
      return;
    }
    setPending({
      raw,
      source,
      preview: previewBackup(parsed.payload, parsed.kind === 'envelope' ? parsed.envelope : null),
      warnings: parsed.warnings,
    });
  };

  const pickBackupFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled) return;
      const asset = res.assets[0];
      if (!asset) return;
      const picked = new File(asset.uri);
      if (picked.size > MAX_BACKUP_BYTES || (asset.size && asset.size > MAX_BACKUP_BYTES)) {
        Alert.alert('File too large', 'Backup files are limited to 5 MB.');
        return;
      }
      const text = await picked.text();
      if (text.length > MAX_BACKUP_BYTES) {
        Alert.alert('File too large', 'Backup files are limited to 5 MB.');
        return;
      }
      stageRestore(text, asset.name);
    } catch (e: any) {
      Alert.alert('Could not read file', e?.message ?? 'Pick a JSON backup exported from SSC Mock.');
    }
  };

  const applyPendingRestore = () => {
    if (!pending) return;
    const before = currentBackupJson();
    const res = importProgressJson(pending.raw);
    if (!res.ok) {
      Alert.alert('Restore failed', res.error);
      return;
    }
    mmkv.set(PREVIOUS_SNAPSHOT_KEY, before);
    setPending(null);
    setBackupText('');
    setRestoreOpen(false);
    void syncDailyReminder(useAppStore.getState().gkSettings);
    Alert.alert('Backup restored', res.summary, [
      { text: 'OK' },
      {
        text: 'Undo',
        style: 'destructive',
        onPress: () => {
          const undo = importProgressJson(before);
          if (!undo.ok) {
            Alert.alert('Undo failed', undo.error);
            return;
          }
          mmkv.remove(PREVIOUS_SNAPSHOT_KEY);
          void syncDailyReminder(useAppStore.getState().gkSettings);
          Alert.alert('Restore undone', 'Your previous progress is back.');
        },
      },
    ]);
  };

  const confirmReset = () => {
    Alert.alert(
      'Clear All Progress?',
      'This removes your bookmarks, mistakes, completed sets, points, streak and daily quiz status. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Everything',
          style: 'destructive',
          onPress: () => {
            resetAllProgress();
            void syncDailyReminder(useAppStore.getState().gkSettings);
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
            <Ionicons name={darkMode ? 'moon' : 'sunny'} size={22} color={theme.primary} />
            <Text style={styles.settingLabel}>Dark Mode</Text>
          </View>
          <Switch
            value={darkMode}
            onValueChange={toggleDarkMode}
            thumbColor={theme.primary}
            trackColor={{ false: theme.border, true: theme.primaryBorder }}
          />
        </View>
        <View style={[styles.settingRow, styles.settingRowNext]}>
          <View style={styles.settingLeft}>
            <Ionicons name="shuffle" size={22} color={theme.primary} />
            <Text style={styles.settingLabel}>Shuffle Question Order</Text>
          </View>
          <Switch
            value={shuffleQuestions}
            onValueChange={toggleShuffleQuestions}
            thumbColor={theme.primary}
            trackColor={{ false: theme.border, true: theme.primaryBorder }}
          />
        </View>
        <View style={[styles.settingRow, styles.settingRowNext]}>
          <View style={styles.settingLeft}>
            <Ionicons name="options" size={22} color={theme.primary} />
            <Text style={styles.settingLabel}>Shuffle Answer Options</Text>
          </View>
          <Switch
            value={shuffleOptions}
            onValueChange={toggleShuffleOptions}
            thumbColor={theme.primary}
            trackColor={{ false: theme.border, true: theme.primaryBorder }}
          />
        </View>
        <Text style={styles.helperText}>
          Shuffling prevents memorizing answer positions on retakes. Options like “All of the above” or “Both A and B” are automatically kept in order.
        </Text>
        <View style={styles.fontCard}>
          <View style={styles.settingLeft}>
            <Ionicons name="text" size={22} color={theme.primary} />
            <Text style={styles.settingLabel}>Quiz & Passage Text Size</Text>
          </View>
          <View style={styles.fontChips}>
            {(
              [
                { id: 'compact', label: 'Compact' },
                { id: 'normal', label: 'Normal' },
                { id: 'large', label: 'Large' },
              ] as { id: FontScaleMode; label: string }[]
            ).map(opt => {
              const active = fontScale === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.fontChip, active && styles.fontChipActive]}
                  onPress={() => setFontScale(opt.id)}
                >
                  <Text style={[styles.fontChipText, active && styles.fontChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Statistics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Streak</Text>
            <Text style={styles.statValue}>🔥 {streak}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Points</Text>
            <Text style={styles.statValue}>★ {formatNumber(points)}</Text>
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
        <View style={styles.backupRow}>
          <TouchableOpacity style={styles.backupBtn} onPress={exportBackup} activeOpacity={0.8}>
            <Ionicons name="share-outline" size={18} color={theme.primary} />
            <Text style={styles.backupBtnText}>Export Text</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backupBtn} onPress={() => void exportBackupFile()} activeOpacity={0.8}>
            <Ionicons name="document-outline" size={18} color={theme.primary} />
            <Text style={styles.backupBtnText}>Export File</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.backupRow}>
          <TouchableOpacity style={styles.backupBtn} onPress={() => setRestoreOpen(true)} activeOpacity={0.8}>
            <Ionicons name="download-outline" size={18} color={theme.primary} />
            <Text style={styles.backupBtnText}>Restore Backup</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.dangerBtn} onPress={confirmReset} activeOpacity={0.8}>
          <Ionicons name="trash" size={20} color={theme.danger} />
          <Text style={styles.dangerBtnText}>Clear All Progress</Text>
        </TouchableOpacity>
        <Text style={styles.helperText}>
          Export shares or saves a versioned JSON backup (with checksum) of your progress; Restore accepts a backup file or pasted backup text and shows a preview before replacing anything. Clearing removes bookmarks, mistakes, completed sets, points, streak and daily quiz status.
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
            <Ionicons name="information-circle" size={22} color={theme.primary} />
            <Text style={styles.settingLabel}>About & App Version</Text>
          </View>
          <Text style={styles.settingValue}>{appVersion}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.settingRow, styles.settingRowNext]} onPress={() => router.push('/about')}>
          <View style={styles.settingLeft}>
            <Ionicons name="document-text" size={22} color={theme.primary} />
            <Text style={styles.settingLabel}>Quiz & Point Rules</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
        </TouchableOpacity>
      </View>

      <Modal
        visible={restoreOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setRestoreOpen(false);
          setPending(null);
          setBackupText('');
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {pending ? (
              <>
                <Text style={styles.modalTitle}>Confirm Restore</Text>
                <Text style={styles.modalSub}>
                  From {pending.source}. This replaces your current progress.
                </Text>
                <View style={styles.previewBox}>
                  <Text style={styles.previewLine}>Bookmarks: {pending.preview.bookmarks}</Text>
                  <Text style={styles.previewLine}>Mistakes: {pending.preview.mistakes}</Text>
                  <Text style={styles.previewLine}>Completed sets: {pending.preview.completedSets}</Text>
                  {pending.preview.dormantSets > 0 ? (
                    <Text style={styles.previewLine}>
                      Unmatched old sets kept: {pending.preview.dormantSets}
                    </Text>
                  ) : null}
                  {pending.preview.points !== null ? (
                    <Text style={styles.previewLine}>Points: {pending.preview.points}</Text>
                  ) : null}
                  {pending.preview.streak !== null ? (
                    <Text style={styles.previewLine}>Streak: {pending.preview.streak} days</Text>
                  ) : null}
                  {pending.preview.appVersion ? (
                    <Text style={styles.previewLine}>
                      Made by app {pending.preview.appVersion}
                      {pending.preview.contentRelease
                        ? ` · content ${pending.preview.contentRelease}`
                        : ''}
                    </Text>
                  ) : null}
                </View>
                {pending.warnings.map((w, i) => (
                  <Text key={i} style={styles.previewWarn}>
                    {w}
                  </Text>
                ))}
                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setPending(null)}>
                    <Text style={styles.modalCancelText}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.modalApplyBtn} onPress={applyPendingRestore}>
                    <Text style={styles.modalApplyText}>Restore</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.modalTitle}>Restore Progress Backup</Text>
                <Text style={styles.modalSub}>
                  Pick a backup file, or paste the JSON text created by Export Text.
                </Text>
                <TouchableOpacity
                  style={styles.pickFileBtn}
                  onPress={() => void pickBackupFile()}
                  activeOpacity={0.8}
                >
                  <Ionicons name="folder-open-outline" size={18} color={theme.primary} />
                  <Text style={styles.pickFileText}>Choose Backup File</Text>
                </TouchableOpacity>
                <TextInput
                  style={styles.modalInput}
                  value={backupText}
                  onChangeText={setBackupText}
                  placeholder='{"format":"ssc-mock-backup","formatVersion":2,...}'
                  placeholderTextColor={theme.textMuted}
                  multiline
                  textAlignVertical="top"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.modalCancelBtn}
                    onPress={() => {
                      setRestoreOpen(false);
                      setBackupText('');
                    }}
                  >
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.modalApplyBtn}
                    onPress={() => {
                      if (!backupText.trim()) {
                        Alert.alert('Empty input', 'Paste your exported JSON backup first.');
                        return;
                      }
                      stageRestore(backupText, 'pasted text');
                    }}
                  >
                    <Text style={styles.modalApplyText}>Preview</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 48 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 17, fontWeight: '700' as const, color: t.text, marginBottom: 10 },
  settingRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, padding: 15, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  settingRowNext: { marginTop: 8 },
  settingLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, flexShrink: 1 },
  settingLabel: { fontSize: 15, fontWeight: '600' as const, color: t.text },
  settingValue: { fontSize: 14, fontWeight: '600' as const, color: t.textSub },
  helperText: { fontSize: 12, color: t.textSub, lineHeight: 17, marginTop: 8, paddingHorizontal: 2 },
  fontCard: { marginTop: 10, backgroundColor: t.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: t.border, gap: 10 },
  fontChips: { flexDirection: 'row' as const, gap: 8 },
  fontChip: { flex: 1, alignItems: 'center' as const, paddingVertical: 8, borderRadius: 10, backgroundColor: t.bg, borderWidth: 1, borderColor: t.border },
  fontChipActive: { backgroundColor: t.primary, borderColor: t.primary },
  fontChipText: { fontSize: 13, fontWeight: '600' as const, color: t.textSub },
  fontChipTextActive: { color: '#fff' },
  statsGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, justifyContent: 'space-between' as const, gap: 10 },
  statCard: { width: '48%' as const, flexGrow: 1, backgroundColor: t.card, borderRadius: 14, padding: 16, alignItems: 'center' as const, borderWidth: 1, borderColor: t.border },
  statLabel: { fontSize: 12, color: t.textSub },
  statValue: { fontSize: 22, fontWeight: '700' as const, color: t.text, marginTop: 4 },
  dangerBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.dangerSoft, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: t.dangerBorder },
  dangerBtnText: { fontSize: 15, fontWeight: '700' as const, color: t.danger },
  updateCard: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 15 },
  updateRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  updateRowNext: { marginTop: 8 },
  updateLabel: { fontSize: 14, color: t.textSub },
  updateValue: { fontSize: 14, fontWeight: '600' as const, color: t.text, maxWidth: '60%' as const },
  updateMessage: { fontSize: 13, color: t.warning, marginTop: 12, lineHeight: 18 },
  updateMessageSuccess: { color: t.success },
  updateBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.primary, paddingVertical: 12, borderRadius: 10, marginTop: 14 },
  updateBtnDisabled: { backgroundColor: t.primaryBorder, opacity: 0.7 },
  updateBtnText: { fontSize: 14, fontWeight: '700' as const, color: '#fff' },
  backupRow: { flexDirection: 'row' as const, gap: 10, marginBottom: 10 },
  backupBtn: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, backgroundColor: t.primarySoft, borderWidth: 1, borderColor: t.primaryBorder, paddingVertical: 12, borderRadius: 12 },
  backupBtnText: { fontSize: 14, fontWeight: '700' as const, color: t.primary },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center' as const, padding: 18 },
  modalCard: { backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border, padding: 16 },
  modalTitle: { fontSize: 17, fontWeight: '700' as const, color: t.text },
  modalSub: { fontSize: 12, color: t.textSub, marginTop: 4, marginBottom: 12 },
  modalInput: { height: 150, backgroundColor: t.bg, borderWidth: 1, borderColor: t.border, borderRadius: 10, padding: 10, fontSize: 12, color: t.text },
  modalActions: { flexDirection: 'row' as const, gap: 10, marginTop: 14 },
  modalCancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: t.elevated, alignItems: 'center' as const },
  modalCancelText: { fontSize: 14, fontWeight: '600' as const, color: t.text },
  modalApplyBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: t.primary, alignItems: 'center' as const },
  modalApplyText: { fontSize: 14, fontWeight: '700' as const, color: '#fff' },
  previewBox: { backgroundColor: t.bg, borderRadius: 10, borderWidth: 1, borderColor: t.border, padding: 12, gap: 4 },
  previewLine: { fontSize: 13, color: t.text },
  previewWarn: { fontSize: 12, color: t.warning, lineHeight: 17, marginTop: 8 },
  pickFileBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: t.primarySoft, borderWidth: 1, borderColor: t.primaryBorder, paddingVertical: 12, borderRadius: 10, marginBottom: 10 },
  pickFileText: { fontSize: 14, fontWeight: '700' as const, color: t.primary },
});
