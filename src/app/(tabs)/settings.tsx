import { useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Directory, File } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import { useAppStore } from '../../store/useAppStore';
import {
  exportBackupViaShare,
  importBackupSnapshot,
  runSafBackup,
} from '../../services/backupService';
import { rescheduleAllNotifications } from '../../notifications/notificationService';
import { ScreenShell } from '../../components/ScreenShell';
import { getTheme, THEMES } from '../../theme/themes';
import { ThemeId } from '../../db/schema';
import { playThemeChime, triggerMoodHaptic } from '../../utils/soundPlayer';
import { AnimatedModal } from '../../components/AnimatedModal';

const THEME_LIST: ThemeId[] = ['pink', 'joy', 'sad', 'angry', 'fear'];

export default function SettingsScreen() {
  const settings = useAppStore((s) => s.settings);
  const setSetting = useAppStore((s) => s.setSetting);
  const setTheme = useAppStore((s) => s.setTheme);
  const loadApp = useAppStore((s) => s.loadApp);
  const backupError = useAppStore((s) => s.backupError);
  const setBackupError = useAppStore((s) => s.setBackupError);
  const theme = getTheme(settings.active_theme);

  const [nameInput, setNameInput] = useState(settings.user_name);
  const [intervalInput, setIntervalInput] = useState(settings.resolution_interval_days || '7');
  const [timeInput, setTimeInput] = useState(settings.resolution_reminder_time || '09:00');
  const [pendingImportJson, setPendingImportJson] = useState<string | null>(null);

  const handleSelectTheme = async (id: ThemeId) => {
    triggerMoodHaptic(id);
    playThemeChime(id);
    await setTheme(id);
  };

  const handleSaveName = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    await setSetting('user_name', trimmed);
    Alert.alert('Saved', 'Your name has been updated.');
  };

  const handleSaveReminderConfig = async () => {
    const days = Math.max(1, Number.parseInt(intervalInput, 10) || 7);
    const timeMatch = /^([01]?\d|2[0-3]):[0-5]\d$/.test(timeInput.trim()) ? timeInput.trim() : '09:00';
    setIntervalInput(String(days));
    setTimeInput(timeMatch);
    await setSetting('resolution_interval_days', String(days));
    await setSetting('resolution_reminder_time', timeMatch);
    await rescheduleAllNotifications(useAppStore.getState().settings);
    Alert.alert('Updated', `Resolutions check in every ${days} day(s) at ${timeMatch}.`);
  };

  const handleToggleQuiet = async (v: boolean) => {
    await setSetting('quiet_hours_enabled', v ? '1' : '0');
    await rescheduleAllNotifications(useAppStore.getState().settings);
  };

  const handlePickFolder = async () => {
    try {
      const dir = await Directory.pickDirectoryAsync();
      await setSetting('backup_dir_uri', dir.uri);
      setBackupError(null);
      Alert.alert('Backup folder set', `Weekly backups will save to "${dir.name}".`);
    } catch (err) {
      Alert.alert(
        'Folder not changed',
        err instanceof Error ? err.message : 'Please select a subfolder.'
      );
    }
  };

  const handleBackupNow = async () => {
    if (!settings.backup_dir_uri) {
      Alert.alert('No folder set', 'Pick a weekly backup folder first.');
      return;
    }
    try {
      const filename = await runSafBackup(settings.backup_dir_uri);
      await loadApp();
      setBackupError(null);
      Alert.alert('Backup saved', filename);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setBackupError(msg);
      Alert.alert('Backup failed', 'Please re-select your backup folder.');
    }
  };

  const applyImport = async (
    raw: string,
    mode: 'merge' | 'replace',
    doneTitle: string,
    doneMessage: string
  ) => {
    try {
      await importBackupSnapshot(raw, mode);
      await loadApp();
      await rescheduleAllNotifications(useAppStore.getState().settings);
      Alert.alert(doneTitle, doneMessage);
    } catch (err) {
      Alert.alert('Import failed', err instanceof Error ? err.message : String(err));
    }
  };

  const handleImport = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const raw = await new File(picked.assets[0].uri).text();
      setPendingImportJson(raw);
    } catch (err) {
      Alert.alert('Import failed', err instanceof Error ? err.message : String(err));
    }
  };

  const lastBackupText = settings.last_backup_at
    ? new Date(Number(settings.last_backup_at)).toLocaleString()
    : 'Never';

  return (
    <ScreenShell page="settings">
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.title, { color: theme.text }]}>Settings</Text>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Mood Theme & Chime</Text>
          <View style={styles.themeGrid}>
            {THEME_LIST.map((id) => {
              const t = THEMES[id];
              const active = theme.id === id;
              return (
                <Pressable
                  key={id}
                  style={[
                    styles.themeChip,
                    {
                      backgroundColor: active ? t.primary : theme.chipBg,
                      borderColor: active ? t.accent : theme.surfaceBorder,
                    },
                  ]}
                  onPress={() => handleSelectTheme(id)}
                >
                  <View style={[styles.swatch, { backgroundColor: t.pageBg.home }]} />
                  <Text style={[styles.themeChipText, { color: active ? t.primaryText : theme.text }]}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            style={[styles.secondaryBtn, { backgroundColor: theme.chipBg }]}
            onPress={() => playThemeChime(theme.id)}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
              Preview Current Theme Sound
            </Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Profile</Text>
          <TextInput
            style={[styles.input, { borderColor: theme.surfaceBorder, color: theme.text }]}
            value={nameInput}
            onChangeText={setNameInput}
            placeholder="Your name"
            placeholderTextColor={theme.textMuted}
          />
          <Pressable style={[styles.btn, { backgroundColor: theme.primary }]} onPress={handleSaveName}>
            <Text style={[styles.btnText, { color: theme.primaryText }]}>Save Name</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Resolution & Task Reminders</Text>
          <Text style={[styles.label, { color: theme.text }]}>
            Resolution check-in interval (days)
          </Text>
          <TextInput
            style={[styles.input, { borderColor: theme.surfaceBorder, color: theme.text }]}
            value={intervalInput}
            onChangeText={setIntervalInput}
            keyboardType="number-pad"
          />
          <Text style={[styles.label, { color: theme.text }]}>Check-in time (HH:MM, 24h)</Text>
          <TextInput
            style={[styles.input, { borderColor: theme.surfaceBorder, color: theme.text }]}
            value={timeInput}
            onChangeText={setTimeInput}
            placeholder="09:00"
            placeholderTextColor={theme.textMuted}
          />
          <Pressable
            style={[styles.btn, { backgroundColor: theme.primary }]}
            onPress={handleSaveReminderConfig}
          >
            <Text style={[styles.btnText, { color: theme.primaryText }]}>Save Reminder Cadence</Text>
          </Pressable>
          <View style={styles.switchRow}>
            <Text style={[styles.label, { color: theme.text }]}>Quiet Hours (23:00–07:00)</Text>
            <Switch value={settings.quiet_hours_enabled === '1'} onValueChange={handleToggleQuiet} />
          </View>
          <View style={styles.switchRow}>
            <Text style={[styles.label, { color: theme.text }]}>Reduce Motion</Text>
            <Switch
              value={settings.reduce_motion === '1'}
              onValueChange={(v) => setSetting('reduce_motion', v ? '1' : '0')}
            />
          </View>
          <Pressable
            style={[styles.secondaryBtn, { backgroundColor: theme.chipBg }]}
            onPress={() => Linking.openSettings()}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
              Open System Settings
            </Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Backups & Data</Text>
          {backupError && (
            <Text style={[styles.errorText, { color: theme.danger }]}>
              Backup folder error: {backupError}
            </Text>
          )}
          <Text style={[styles.muted, { color: theme.textMuted }]}>Last backup: {lastBackupText}</Text>
          <Text style={[styles.muted, { color: theme.textMuted }]} numberOfLines={2}>
            Folder: {settings.backup_dir_uri ? settings.backup_dir_uri : 'Not set'}
          </Text>
          <View style={styles.row}>
            <Pressable
              style={[styles.secondaryBtn, styles.flex, { backgroundColor: theme.chipBg }]}
              onPress={handlePickFolder}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.text }]}>Pick Folder</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, styles.flex, { backgroundColor: theme.primary }]}
              onPress={handleBackupNow}
            >
              <Text style={[styles.btnText, { color: theme.primaryText }]}>Backup Now</Text>
            </Pressable>
          </View>
          <View style={styles.row}>
            <Pressable
              style={[styles.secondaryBtn, styles.flex, { backgroundColor: theme.chipBg }]}
              onPress={() => exportBackupViaShare().catch((e) => Alert.alert('Error', String(e)))}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.text }]}>Export JSON</Text>
            </Pressable>
            <Pressable
              style={[styles.secondaryBtn, styles.flex, { backgroundColor: theme.chipBg }]}
              onPress={handleImport}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.text }]}>Import JSON</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <AnimatedModal
        visible={pendingImportJson !== null}
        onClose={() => setPendingImportJson(null)}
        variant="center"
      >
        <Text style={[styles.modalTitle, { color: theme.text }]}>Restore Backup</Text>
        <Text style={[styles.modalDesc, { color: theme.textMuted }]}>
          Choose how to import this snapshot onto your device:
        </Text>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.importOption,
            { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder },
            pressed && styles.pressed,
          ]}
          onPress={() => {
            const raw = pendingImportJson;
            setPendingImportJson(null);
            if (raw) {
              applyImport(raw, 'merge', 'Imported', 'Missing records added and notifications updated.');
            }
          }}
        >
          <Text style={[styles.importOptionTitle, { color: theme.text }]}>Merge (Add Missing)</Text>
          <Text style={[styles.importOptionSub, { color: theme.textMuted }]}>
            Keeps your current items and inserts only IDs that don&rsquo;t exist locally.
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.importOption,
            { backgroundColor: theme.chipBg, borderColor: theme.danger },
            pressed && styles.pressed,
          ]}
          onPress={() => {
            const raw = pendingImportJson;
            setPendingImportJson(null);
            if (raw) {
              applyImport(raw, 'replace', 'Restored', 'Data replaced from backup and notifications rescheduled.');
            }
          }}
        >
          <Text style={[styles.importOptionTitle, { color: theme.danger }]}>Replace All</Text>
          <Text style={[styles.importOptionSub, { color: theme.textMuted }]}>
            Clears existing tasks, resolutions, and notes before loading the backup.
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.cancelGhost, pressed && styles.pressed]}
          onPress={() => setPendingImportJson(null)}
        >
          <Text style={[styles.cancelGhostText, { color: theme.textMuted }]}>Cancel</Text>
        </Pressable>
      </AnimatedModal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 116, gap: 16 },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 26 },
  card: { borderRadius: 20, padding: 16, gap: 10, borderWidth: 1 },
  sectionTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  swatch: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,0,0,0.2)' },
  themeChipText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  label: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  muted: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  errorText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  btn: { borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  secondaryBtn: { borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  secondaryBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  modalTitle: { fontFamily: 'Fredoka_600SemiBold', fontSize: 22 },
  modalDesc: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, lineHeight: 20 },
  importOption: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  importOptionTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  importOptionSub: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 17 },
  cancelGhost: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  cancelGhostText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  pressed: { opacity: 0.84, transform: [{ scale: 0.97 }] },
});
