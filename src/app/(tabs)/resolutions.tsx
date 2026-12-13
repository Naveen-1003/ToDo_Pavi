import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppStore } from '../../store/useAppStore';
import {
  createResolution,
  deleteResolution,
  listResolutions,
} from '../../services/resolutionService';
import { rebuildResolutionBundles } from '../../notifications/notificationService';
import { ScreenShell } from '../../components/ScreenShell';
import { getTheme } from '../../theme/themes';

export default function ResolutionsScreen() {
  const resolutions = useAppStore((s) => s.resolutions);
  const settings = useAppStore((s) => s.settings);
  const refreshData = useAppStore((s) => s.refreshData);
  const theme = getTheme(settings.active_theme);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');

  const intervalDays = Number.parseInt(settings.resolution_interval_days || '7', 10) || 7;
  const reminderTime = settings.resolution_reminder_time || '09:00';

  const handleCreate = async () => {
    if (!title.trim()) {
      Alert.alert('Resolution needed', 'Enter something you want to stick to.');
      return;
    }
    await createResolution(title, intervalDays, reminderTime);
    const updated = await listResolutions();
    await rebuildResolutionBundles(updated, settings);
    await refreshData();
    setTitle('');
    setModalOpen(false);
  };

  const handleDelete = (id: string, resTitle: string) => {
    Alert.alert('Delete resolution?', `Remove "${resTitle}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteResolution(id);
          const updated = await listResolutions();
          await rebuildResolutionBundles(updated, settings);
          await refreshData();
        },
      },
    ]);
  };

  return (
    <ScreenShell page="resolutions">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text }]}>Resolutions</Text>
          <Pressable
            style={[styles.addBtn, { backgroundColor: theme.primary }]}
            onPress={() => setModalOpen(true)}
          >
            <Text style={[styles.addBtnText, { color: theme.primaryText }]}>+ New</Text>
          </Pressable>
        </View>

        <Text style={[styles.subtitle, { color: theme.textMuted }]}>
          Check-in cadence: every {intervalDays} day{intervalDays === 1 ? '' : 's'} at {reminderTime}
        </Text>

        <ScrollView contentContainerStyle={styles.list}>
          {resolutions.length === 0 ? (
            <Text style={[styles.empty, { color: theme.textMuted }]}>
              No resolutions yet. Example: &ldquo;I won&rsquo;t eat ice cream hereafter&rdquo;.
            </Text>
          ) : (
            resolutions.map((r) => (
              <View
                key={r.id}
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.surfaceBorder },
                ]}
              >
                <View style={styles.cardBody}>
                  <Text style={[styles.resTitle, { color: theme.text }]}>{r.title}</Text>
                  <Text style={[styles.meta, { color: theme.textMuted }]}>
                    Next check-in: {new Date(r.next_due_at).toLocaleDateString()}
                  </Text>
                  {r.last_answer && (
                    <Text
                      style={[
                        styles.badge,
                        { backgroundColor: theme.chipBg, color: theme.text },
                      ]}
                    >
                      Last check-in: {r.last_answer === 'yes' ? 'Following' : 'Missed'}
                    </Text>
                  )}
                </View>
                <Pressable onPress={() => handleDelete(r.id, r.title)} style={styles.delBtn}>
                  <Text style={[styles.delText, { color: theme.danger }]}>Delete</Text>
                </Pressable>
              </View>
            ))
          )}
        </ScrollView>
      </View>

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.isDark ? '#1E293B' : '#FFFFFF' }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>New Resolution</Text>
            <TextInput
              style={[styles.input, { borderColor: theme.surfaceBorder, color: theme.text }]}
              placeholder="e.g. I won't eat ice cream hereafter"
              placeholderTextColor={theme.textMuted}
              value={title}
              onChangeText={setTitle}
            />
            <View style={styles.row}>
              <Pressable style={styles.cancelBtn} onPress={() => setModalOpen(false)}>
                <Text style={[styles.cancelText, { color: theme.textMuted }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, { backgroundColor: theme.primary }]}
                onPress={handleCreate}
              >
                <Text style={[styles.saveText, { color: theme.primaryText }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 26 },
  subtitle: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  addBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  addBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  list: { gap: 10, paddingBottom: 116 },
  empty: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, textAlign: 'center', marginTop: 28 },
  card: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardBody: { flex: 1, gap: 4 },
  resTitle: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15 },
  meta: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  badge: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  delBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  delText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  modalTitle: { fontFamily: 'Fredoka_600SemiBold', fontSize: 22 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  row: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  cancelText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  saveBtn: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  saveText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
});
