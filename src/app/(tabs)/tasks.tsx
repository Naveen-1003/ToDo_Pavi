import { useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useIsFocused } from 'expo-router';
import { useAppStore } from '../../store/useAppStore';
import { createTask, deleteTask, toggleTaskComplete } from '../../services/dataService';
import { cancelEntityNotifications, scheduleTaskAlerts } from '../../notifications/notificationService';
import { filterTasks, TaskFilter } from '../../utils/taskFilters';
import { ScreenShell } from '../../components/ScreenShell';
import { getTheme, ThemeTokens } from '../../theme/themes';
import { withAlpha } from '../../theme/colors';
import { playThemeChime, triggerMoodHaptic } from '../../utils/soundPlayer';
import { AnimatedModal, ConfirmDialog } from '../../components/AnimatedModal';
import {
  AnimatedCheckbox,
  AnimatedChip,
  FadeColorText,
  PressableScale,
  Reveal,
} from '../../components/motion';
import { TaskRow } from '../../db/schema';
import { DoraActions, DoraInput, EmptyState } from '../../components/doraemon';

const FILTERS: { key: TaskFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
];

function taskStatus(t: TaskRow, theme: ThemeTokens, now: number) {
  if (t.is_completed === 1) return { label: 'Completed', color: theme.success, bar: theme.success };
  if (t.deadline_at == null) return { label: 'No deadline', color: theme.textMuted, bar: theme.surfaceBorder };
  const time = new Date(t.deadline_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (t.deadline_at < now) return { label: `Overdue · ${time}`, color: theme.danger, bar: theme.danger };
  const sameDay = new Date(t.deadline_at).toDateString() === new Date(now).toDateString();
  if (sameDay) return { label: `Today · ${time}`, color: theme.primary, bar: theme.accent };
  const date = new Date(t.deadline_at).toLocaleDateString([], { month: 'short', day: 'numeric' });
  return { label: `${date} · ${time}`, color: theme.textMuted, bar: theme.surfaceBorder };
}

export default function TasksScreen() {
  const focused = useIsFocused();
  const tasks = useAppStore((s) => s.tasks);
  const settings = useAppStore((s) => s.settings);
  const refreshData = useAppStore((s) => s.refreshData);
  const triggerCelebration = useAppStore((s) => s.triggerCelebration);
  const theme = getTheme(settings.active_theme);

  const [filter, setFilter] = useState<TaskFilter>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [deadline, setDeadline] = useState(() => new Date(Date.now() + 3600_000));
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  const openCount = useMemo(() => tasks.filter((t) => t.is_completed === 0).length, [tasks]);
  const doneCount = tasks.length - openCount;
  const nowMs = Date.now();

  const visibleTasks = useMemo(
    () => filterTasks(tasks, filter, search),
    [tasks, filter, search]
  );

  const handleSave = async () => {
    if (!title.trim()) {
      setTitleError('Please enter a task title.');
      return;
    }
    const created = await createTask({ title, notes, deadlineAt: deadline.getTime() });
    await scheduleTaskAlerts(created, settings);
    await refreshData();
    triggerCelebration('gadget', false);
    setTitle('');
    setNotes('');
    setTitleError(null);
    setModalOpen(false);
  };

  const handleToggle = async (id: string, currentDone: number) => {
    const nextDone = currentDone === 0;
    await toggleTaskComplete(id, nextDone);
    await refreshData();
    if (nextDone) {
      triggerMoodHaptic(theme.id);
      playThemeChime(theme.id);
      triggerCelebration('task_done', true);
      cancelEntityNotifications('task', id).catch(console.error);
    } else {
      const task = tasks.find((t) => t.id === id);
      if (task) scheduleTaskAlerts({ ...task, is_completed: 0 }, settings).catch(console.error);
    }
  };

  const confirmDeleteTask = async () => {
    if (!pendingDelete) return;
    const { id } = pendingDelete;
    setPendingDelete(null);
    await cancelEntityNotifications('task', id);
    await deleteTask(id);
    await refreshData();
  };

  const onPickerChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setPickerMode(null);
    if (!selected) return;
    const next = new Date(deadline);
    if (pickerMode === 'date') {
      next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    } else if (pickerMode === 'time') {
      next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    }
    setDeadline(next);
  };

  return (
    <ScreenShell page="tasks">
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Tasks</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              {openCount} open · {doneCount} done
            </Text>
          </View>
          <PressableScale
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.addBtn,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
            ]}
            onPress={() => {
              setTitleError(null);
              setDeadline(new Date(Date.now() + 3600_000));
              setModalOpen(true);
            }}
          >
            <Text style={[styles.addBtnText, { color: theme.primaryText }]}>+ New Task</Text>
          </PressableScale>
        </View>

        <DoraInput placeholder="Search tasks..." value={search} onChangeText={setSearch} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {FILTERS.map((f) => (
            <AnimatedChip
              key={f.key}
              label={f.label}
              active={filter === f.key}
              onPress={() => setFilter(f.key)}
              activeBg={theme.primary}
              inactiveBg={theme.chipBg}
              activeText={theme.primaryText}
              inactiveText={theme.text}
              style={styles.chip}
            />
          ))}
        </ScrollView>

        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {visibleTasks.length === 0 ? (
            <Reveal
              key="empty"
              style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}
            >
              <EmptyState
                title="No tasks here"
                message="Tap + New Task to schedule a deadline and reminder."
                paused={!focused}
              />
            </Reveal>
          ) : (
            visibleTasks.map((t, i) => {
              const done = t.is_completed === 1;
              const status = taskStatus(t, theme, nowMs);
              return (
                <Reveal
                  key={t.id}
                  index={i}
                  list
                  style={[
                    styles.card,
                    { backgroundColor: theme.surface, borderColor: theme.surfaceBorder },
                  ]}
                >
                  <View style={[styles.statusBar, { backgroundColor: status.bar }]} />
                  <PressableScale
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                    accessibilityLabel={t.title}
                    style={styles.checkArea}
                    scaleTo={0.985}
                    onPress={() => handleToggle(t.id, t.is_completed)}
                  >
                    <View style={styles.checkWrap}>
                      <AnimatedCheckbox
                        checked={done}
                        color={theme.primary}
                        checkColor={theme.primaryText}
                      />
                    </View>
                    <View style={styles.cardBody}>
                      <FadeColorText
                        active={done}
                        from={theme.text}
                        to={theme.textMuted}
                        style={[styles.taskTitle, done && styles.taskTitleDone]}
                      >
                        {t.title}
                      </FadeColorText>
                      {t.notes ? (
                        <Text style={[styles.taskNotes, { color: theme.textMuted }]} numberOfLines={2}>
                          {t.notes}
                        </Text>
                      ) : null}
                      <Text style={[styles.deadlineText, { color: status.color }]}>{status.label}</Text>
                    </View>
                  </PressableScale>
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${t.title}`}
                    onPress={() => setPendingDelete({ id: t.id, title: t.title })}
                    style={[styles.delBtn, { borderColor: withAlpha(theme.danger, 0.45) }]}
                  >
                    <Text style={[styles.delText, { color: theme.danger }]}>Delete</Text>
                  </PressableScale>
                </Reveal>
              );
            })
          )}
        </ScrollView>
      </View>

      <AnimatedModal
        visible={modalOpen}
        onClose={() => {
          setPickerMode(null);
          setModalOpen(false);
        }}
        variant="sheet"
      >
        <Text style={[styles.modalTitle, { color: theme.text }]}>New Task</Text>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Title</Text>
          <DoraInput
            error={Boolean(titleError)}
            placeholder="What needs to get done?"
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

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Notes (optional)</Text>
          <DoraInput
            style={styles.multiline}
            placeholder="Extra context, links, or checklist..."
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Deadline</Text>
          <View style={styles.row}>
            <PressableScale
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.pickerBtn,
                { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder, borderWidth: 1 },
                pressed && styles.pressed,
              ]}
              onPress={() => setPickerMode('date')}
            >
              <Text style={[styles.pickerTag, { color: theme.textMuted }]}>Date</Text>
              <Text style={[styles.pickerBtnText, { color: theme.text }]}>
                {deadline.toLocaleDateString()}
              </Text>
            </PressableScale>
            <PressableScale
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.pickerBtn,
                { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder, borderWidth: 1 },
                pressed && styles.pressed,
              ]}
              onPress={() => setPickerMode('time')}
            >
              <Text style={[styles.pickerTag, { color: theme.textMuted }]}>Time</Text>
              <Text style={[styles.pickerBtnText, { color: theme.text }]}>
                {deadline.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </PressableScale>
          </View>
        </View>

        {pickerMode && (
          <DateTimePicker
            value={deadline}
            mode={pickerMode}
            display="default"
            onChange={onPickerChange}
          />
        )}

        <DoraActions
          confirmLabel="Save Task"
          onCancel={() => {
            setPickerMode(null);
            setModalOpen(false);
          }}
          onConfirm={handleSave}
        />
      </AnimatedModal>

      <ConfirmDialog
        visible={pendingDelete !== null}
        title="Delete task?"
        message={
          pendingDelete
            ? `Remove "${pendingDelete.title}" and cancel its scheduled reminders?`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDeleteTask}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 28 },
  subtitle: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12.5, marginTop: -2 },
  addBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  search: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  chipRow: { flexGrow: 0, maxHeight: 44 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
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
  emptyText: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center' },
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
  statusBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  checkWrap: { marginTop: 1 },
  checkArea: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkMark: { fontSize: 14, fontWeight: '700' },
  cardBody: { flex: 1, gap: 4 },
  taskTitle: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15 },
  taskTitleDone: { textDecorationLine: 'line-through' },
  taskNotes: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13 },
  deadlineText: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  delBtn: { minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  delText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  modalTitle: { fontFamily: 'Fredoka_600SemiBold', fontSize: 24, textAlign: 'center' },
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
  multiline: { minHeight: 74, textAlignVertical: 'top' },
  errorText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  row: { flexDirection: 'row', gap: 10 },
  actionRow: { marginTop: 4 },
  pickerBtn: {
    flex: 1,
    minHeight: 54,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: 'center',
    gap: 2,
  },
  pickerTag: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  pickerBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  saveBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  pressed: { opacity: 0.84, transform: [{ scale: 0.97 }] },
});
