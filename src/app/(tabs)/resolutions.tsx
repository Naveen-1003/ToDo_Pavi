import { useState } from 'react';
import { useIsFocused } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Text,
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
import { withAlpha } from '../../theme/colors';
import { getTheme } from '../../theme/themes';
import { AnimatedModal, ConfirmDialog } from '../../components/AnimatedModal';
import { PressableScale, Reveal } from '../../components/motion';
import { DoraActions, DoraInput, EmptyState } from '../../components/doraemon';

export default function ResolutionsScreen() {
  const focused = useIsFocused();
  const resolutions = useAppStore((s) => s.resolutions);
  const settings = useAppStore((s) => s.settings);
  const refreshData = useAppStore((s) => s.refreshData);
  const theme = getTheme(settings.active_theme);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  const intervalDays = Number.parseInt(settings.resolution_interval_days || '7', 10) || 7;
  const reminderTime = settings.resolution_reminder_time || '09:00';

  const handleCreate = async () => {
    if (!title.trim()) {
      setTitleError('Enter a resolution or habit to check in on.');
      return;
    }
    await createResolution(title, intervalDays, reminderTime);
    const updated = await listResolutions();
    await rebuildResolutionBundles(updated, settings);
    await refreshData();
    setTitle('');
    setTitleError(null);
    setModalOpen(false);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { id } = pendingDelete;
    setPendingDelete(null);
    await deleteResolution(id);
    const updated = await listResolutions();
    await rebuildResolutionBundles(updated, settings);
    await refreshData();
  };

  return (
    <ScreenShell page="resolutions">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text }]}>Resolutions</Text>
          <PressableScale
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.addBtn,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
            ]}
            onPress={() => {
              setTitleError(null);
              setModalOpen(true);
            }}
          >
            <Text style={[styles.addBtnText, { color: theme.primaryText }]}>+ New</Text>
          </PressableScale>
        </View>

        <Text style={[styles.subtitle, { color: theme.textMuted }]}>
          Check-in cadence: every {intervalDays} day{intervalDays === 1 ? '' : 's'} at {reminderTime}
        </Text>

        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {resolutions.length === 0 ? (
            <Reveal style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
              <EmptyState
                title="No resolutions yet"
                message="Example: “I won’t eat ice cream hereafter”."
                paused={!focused}
              />
            </Reveal>
          ) : (
            resolutions.map((r, i) => (
              <Reveal
                key={r.id}
                index={i}
                list
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.surfaceBorder, borderBottomColor: withAlpha(theme.primary, 0.3) },
                ]}
              >
                <View
                  style={[
                    styles.statusBar,
                    {
                      backgroundColor:
                        r.last_answer === 'yes' ? theme.success : r.last_answer === 'no' ? theme.danger : theme.accent,
                    },
                  ]}
                />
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
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${r.title}`}
                  onPress={() => setPendingDelete({ id: r.id, title: r.title })}
                  style={[styles.delBtn, { borderColor: withAlpha(theme.danger, 0.45) }]}
                >
                  <Text style={[styles.delText, { color: theme.danger }]}>Delete</Text>
                </PressableScale>
              </Reveal>
            ))
          )}
        </ScrollView>
      </View>

      <AnimatedModal visible={modalOpen} onClose={() => setModalOpen(false)} variant="sheet">
        <Text style={[styles.modalTitle, { color: theme.text }]}>New Resolution</Text>
        <Text style={[styles.modalHint, { color: theme.textMuted }]}>
          Checks in every {intervalDays} day{intervalDays === 1 ? '' : 's'} at {reminderTime}.
        </Text>
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Commitment</Text>
          <DoraInput
            error={Boolean(titleError)}
            placeholder="e.g. I won't eat ice cream hereafter"
            value={title}
            onChangeText={(val) => {
              setTitle(val);
              if (titleError) setTitleError(null);
            }}
          />
          {titleError && (
            <Text style={[styles.errorText, { color: theme.danger }]}>{titleError}</Text>
          )}
        </View>
        <DoraActions
          onCancel={() => setModalOpen(false)}
          onConfirm={handleCreate}
        />
      </AnimatedModal>

      <ConfirmDialog
        visible={pendingDelete !== null}
        title="Delete resolution?"
        message={
          pendingDelete
            ? `Remove "${pendingDelete.title}" and rebuild upcoming check-in reminders?`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 28 },
  subtitle: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  addBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  list: { gap: 10, paddingBottom: 116 },
  emptyCard: {
    borderRadius: 24,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontFamily: 'Fredoka_500Medium', fontSize: 17 },
  empty: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center' },
  statusBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  card: {
    borderRadius: 22,
    overflow: 'hidden',
    paddingVertical: 14,
    paddingRight: 10,
    paddingLeft: 18,
    borderWidth: 1.5,
    borderBottomWidth: 4,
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
  delBtn: { minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  delText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  modalTitle: { fontFamily: 'Fredoka_600SemiBold', fontSize: 24, textAlign: 'center' },
  modalHint: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center' },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  errorText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  saveBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  pressed: { opacity: 0.84, transform: [{ scale: 0.97 }] },
});
