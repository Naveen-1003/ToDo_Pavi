import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useAppStore } from '../../store/useAppStore';
import { createTask, deleteTask, toggleTaskComplete } from '../../services/dataService';
import { cancelEntityNotifications, scheduleTaskAlerts } from '../../notifications/notificationService';
import { filterTasks, TaskFilter } from '../../utils/taskFilters';
import { ScreenShell } from '../../components/ScreenShell';
import { getTheme } from '../../theme/themes';
import { playThemeChime, triggerMoodHaptic } from '../../utils/soundPlayer';

const FILTERS: { key: TaskFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
];

export default function TasksScreen() {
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
  const [deadline, setDeadline] = useState(() => new Date(Date.now() + 3600_000));
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);

  const visibleTasks = useMemo(
    () => filterTasks(tasks, filter, search),
    [tasks, filter, search]
  );

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Title needed', 'Please enter a task title.');
      return;
    }
    const created = await createTask({ title, notes, deadlineAt: deadline.getTime() });
    await scheduleTaskAlerts(created, settings);
    await refreshData();
    triggerCelebration('gadget', false);
    setTitle('');
    setNotes('');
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

  const handleDelete = (id: string, taskTitle: string) => {
    Alert.alert('Delete task?', `Remove "${taskTitle}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await cancelEntityNotifications('task', id);
          await deleteTask(id);
          await refreshData();
        },
      },
    ]);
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
          <Text style={[styles.title, { color: theme.text }]}>Tasks</Text>
          <Pressable
            style={[styles.addBtn, { backgroundColor: theme.primary }]}
            onPress={() => {
              setDeadline(new Date(Date.now() + 3600_000));
              setModalOpen(true);
            }}
          >
            <Text style={[styles.addBtnText, { color: theme.primaryText }]}>+ New Task</Text>
          </Pressable>
        </View>

        <TextInput
          style={[
            styles.search,
            { backgroundColor: theme.surface, borderColor: theme.surfaceBorder, color: theme.text },
          ]}
          placeholder="Search tasks..."
          placeholderTextColor={theme.textMuted}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                style={[styles.chip, { backgroundColor: active ? theme.primary : theme.chipBg }]}
                onPress={() => setFilter(f.key)}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? theme.primaryText : theme.text },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView contentContainerStyle={styles.list}>
          {visibleTasks.length === 0 ? (
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                No tasks match this filter.
              </Text>
            </View>
          ) : (
            visibleTasks.map((t) => {
              const done = t.is_completed === 1;
              return (
                <View
                  key={t.id}
                  style={[
                    styles.card,
                    { backgroundColor: theme.surface, borderColor: theme.surfaceBorder },
                  ]}
                >
                  <Pressable
                    style={styles.checkArea}
                    onPress={() => handleToggle(t.id, t.is_completed)}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        { borderColor: theme.primary },
                        done && { backgroundColor: theme.primary },
                      ]}
                    >
                      {done && (
                        <Text style={[styles.checkMark, { color: theme.primaryText }]}>✓</Text>
                      )}
                    </View>
                    <View style={styles.cardBody}>
                      <Text
                        style={[
                          styles.taskTitle,
                          { color: done ? theme.textMuted : theme.text },
                          done && styles.taskTitleDone,
                        ]}
                      >
                        {t.title}
                      </Text>
                      {t.notes ? (
                        <Text style={[styles.taskNotes, { color: theme.textMuted }]}>{t.notes}</Text>
                      ) : null}
                      {t.deadline_at != null && (
                        <Text style={[styles.deadlineText, { color: theme.textMuted }]}>
                          Due {new Date(t.deadline_at).toLocaleString()}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                  <Pressable onPress={() => handleDelete(t.id, t.title)} style={styles.delBtn}>
                    <Text style={[styles.delText, { color: theme.danger }]}>Delete</Text>
                  </Pressable>
                </View>
              );
            })
          )}
        </ScrollView>
      </View>

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.isDark ? '#1E293B' : '#FFFFFF' }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>New Task</Text>
            <TextInput
              style={[styles.input, { borderColor: theme.surfaceBorder, color: theme.text }]}
              placeholder="Task title"
              placeholderTextColor={theme.textMuted}
              value={title}
              onChangeText={setTitle}
            />
            <TextInput
              style={[
                styles.input,
                styles.multiline,
                { borderColor: theme.surfaceBorder, color: theme.text },
              ]}
              placeholder="Notes (optional)"
              placeholderTextColor={theme.textMuted}
              value={notes}
              onChangeText={setNotes}
              multiline
            />
            <Text style={[styles.label, { color: theme.text }]}>
              Deadline: {deadline.toLocaleString()}
            </Text>
            <View style={styles.row}>
              <Pressable
                style={[styles.pickerBtn, { backgroundColor: theme.chipBg }]}
                onPress={() => setPickerMode('date')}
              >
                <Text style={[styles.pickerBtnText, { color: theme.text }]}>Pick Date</Text>
              </Pressable>
              <Pressable
                style={[styles.pickerBtn, { backgroundColor: theme.chipBg }]}
                onPress={() => setPickerMode('time')}
              >
                <Text style={[styles.pickerBtnText, { color: theme.text }]}>Pick Time</Text>
              </Pressable>
            </View>

            {pickerMode && (
              <DateTimePicker
                value={deadline}
                mode={pickerMode}
                display="default"
                onChange={onPickerChange}
              />
            )}

            <View style={styles.row}>
              <Pressable style={styles.cancelBtn} onPress={() => setModalOpen(false)}>
                <Text style={[styles.cancelBtnText, { color: theme.textMuted }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, { backgroundColor: theme.primary }]}
                onPress={handleSave}
              >
                <Text style={[styles.saveBtnText, { color: theme.primaryText }]}>Save Task</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 26 },
  addBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  addBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  search: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  chipRow: { flexGrow: 0, maxHeight: 40 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, marginRight: 8 },
  chipText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  list: { gap: 10, paddingBottom: 116 },
  empty: { padding: 32, alignItems: 'center' },
  emptyText: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14 },
  card: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkArea: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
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
  delBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  delText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  modalTitle: { fontFamily: 'Fredoka_600SemiBold', fontSize: 22 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  multiline: { minHeight: 68, textAlignVertical: 'top' },
  label: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  row: { flexDirection: 'row', gap: 10 },
  pickerBtn: { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  pickerBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  cancelBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  saveBtn: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  saveBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
});
