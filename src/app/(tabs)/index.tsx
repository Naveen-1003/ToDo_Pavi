import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppStore } from '../../store/useAppStore';
import { getMonthGrid, groupTasksByDateKey, toLocalDateKey } from '../../utils/taskFilters';
import { ScreenShell } from '../../components/ScreenShell';
import { DoraemonStage } from '../../components/DoraemonStage';
import { getTheme, THEMES } from '../../theme/themes';
import { ThemeId } from '../../db/schema';
import { triggerMoodHaptic } from '../../utils/soundPlayer';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const THEME_ORDER: ThemeId[] = ['pink', 'joy', 'sad', 'angry', 'fear'];

export default function HomeScreen() {
  const settings = useAppStore((s) => s.settings);
  const tasks = useAppStore((s) => s.tasks);
  const resolutions = useAppStore((s) => s.resolutions);
  const setTheme = useAppStore((s) => s.setTheme);
  const theme = getTheme(settings.active_theme);

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selectedKey, setSelectedKey] = useState(() => toLocalDateKey(Date.now()));

  const grouped = useMemo(() => groupTasksByDateKey(tasks), [tasks]);
  const cells = useMemo(() => getMonthGrid(cursor.year, cursor.month), [cursor]);
  const selectedTasks = grouped[selectedKey] ?? [];

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  };

  const cycleTheme = async () => {
    const idx = THEME_ORDER.indexOf(theme.id);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    triggerMoodHaptic(next);
    await setTheme(next);
  };

  return (
    <ScreenShell page="home">
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerRow}>
          <Text style={[styles.greeting, { color: theme.text }]}>
            Hi, {settings.user_name || 'Friend'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Switch mood theme, current ${THEMES[theme.id].label}`}
            style={({ pressed }) => [
              styles.moodPill,
              { backgroundColor: theme.surface, borderColor: theme.surfaceBorder },
              pressed && { opacity: 0.84, transform: [{ scale: 0.96 }] },
            ]}
            onPress={cycleTheme}
          >
            <View style={[styles.moodDot, { backgroundColor: theme.accent }]} />
            <Text style={[styles.moodPillText, { color: theme.text }]}>
              {THEMES[theme.id].label}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
          <View style={styles.calHeader}>
            <Pressable
              onPress={() => shiftMonth(-1)}
              style={[styles.navBtn, { backgroundColor: theme.chipBg }]}
            >
              <Text style={[styles.navBtnText, { color: theme.text }]}>Prev</Text>
            </Pressable>
            <Text style={[styles.calTitle, { color: theme.text }]}>{monthLabel}</Text>
            <Pressable
              onPress={() => shiftMonth(1)}
              style={[styles.navBtn, { backgroundColor: theme.chipBg }]}
            >
              <Text style={[styles.navBtnText, { color: theme.text }]}>Next</Text>
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[styles.weekday, { color: theme.textMuted }]}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell, idx) => {
              if (!cell.dateKey || cell.dayNumber == null) {
                return <View key={`blank-${idx}`} style={styles.cell} />;
              }
              const dayTasks = grouped[cell.dateKey] ?? [];
              const hasOpen = dayTasks.some((t) => t.is_completed === 0);
              const isSelected = cell.dateKey === selectedKey;
              return (
                <Pressable
                  key={cell.dateKey}
                  style={({ pressed }) => [
                    styles.cell,
                    isSelected && { backgroundColor: theme.primary },
                    pressed && { opacity: 0.8 },
                  ]}
                  onPress={() => setSelectedKey(cell.dateKey!)}
                >
                  <Text
                    style={[
                      styles.cellText,
                      { color: isSelected ? theme.primaryText : theme.text },
                    ]}
                  >
                    {cell.dayNumber}
                  </Text>
                  {dayTasks.length > 0 && (
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: hasOpen ? theme.accent : theme.textMuted },
                      ]}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.dayDetail, { borderTopColor: theme.surfaceBorder }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Tasks on {selectedKey}</Text>
            {selectedTasks.length === 0 ? (
              <Text style={[styles.muted, { color: theme.textMuted }]}>
                No tasks scheduled for this date.
              </Text>
            ) : (
              selectedTasks.map((t) => (
                <View key={t.id} style={styles.taskRow}>
                  <Text
                    style={[
                      styles.taskTitle,
                      { color: t.is_completed === 1 ? theme.textMuted : theme.text },
                      t.is_completed === 1 && styles.taskDone,
                    ]}
                  >
                    {t.title}
                  </Text>
                  {t.deadline_at != null && (
                    <Text style={[styles.taskTime, { color: theme.textMuted }]}>
                      {new Date(t.deadline_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  )}
                </View>
              ))
            )}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Active Resolutions</Text>
          {resolutions.length === 0 ? (
            <Text style={[styles.muted, { color: theme.textMuted }]}>
              No active resolutions yet.
            </Text>
          ) : (
            resolutions.map((r) => (
              <View key={r.id} style={styles.taskRow}>
                <Text style={[styles.taskTitle, { color: theme.text }]}>{r.title}</Text>
                <Text style={[styles.taskTime, { color: theme.textMuted }]}>
                  {new Date(r.next_due_at).toLocaleDateString()}
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
          <DoraemonStage height={220} />
        </View>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 116, gap: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { fontFamily: 'Fredoka_600SemiBold', fontSize: 26 },
  moodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  moodDot: { width: 9, height: 9, borderRadius: 5 },
  moodPillText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  card: {
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
  },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  calTitle: { fontFamily: 'Fredoka_500Medium', fontSize: 18 },
  navBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  navBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  weekRow: { flexDirection: 'row' },
  weekday: {
    width: '14.28%',
    textAlign: 'center',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: '14.28%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  cellText: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
  dayDetail: { borderTopWidth: 1, paddingTop: 10, gap: 6 },
  sectionTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  muted: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13 },
  taskRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  taskTitle: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14, flex: 1 },
  taskDone: { textDecorationLine: 'line-through' },
  taskTime: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
});
