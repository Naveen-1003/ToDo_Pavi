import { memo, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useAppStore } from '../../store/useAppStore';
import { getMonthGrid, groupTasksByDateKey, toLocalDateKey } from '../../utils/taskFilters';
import { ScreenShell } from '../../components/ScreenShell';
import { DoraemonStage } from '../../components/DoraemonStage';
import { Card, PressableScale, Reveal, enterAnim, useReduceMotion } from '../../components/motion';
import { getTheme, THEMES, ThemeTokens } from '../../theme/themes';
import { ThemeId } from '../../db/schema';
import { triggerMoodHaptic } from '../../utils/soundPlayer';
import { SectionTitle } from '../../components/doraemon';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const THEME_ORDER: ThemeId[] = ['pink', 'joy', 'sad', 'angry', 'fear'];

interface DayCellProps {
  dayNumber: number;
  selected: boolean;
  isToday: boolean;
  taskCount: number;
  hasOpen: boolean;
  theme: ThemeTokens;
  onPress: () => void;
}

/** One calendar day: spring-pop selection, today ring, and a task dot. */
const DayCell = memo(function DayCell({
  dayNumber,
  selected,
  isToday,
  taskCount,
  hasOpen,
  theme,
  onPress,
}: DayCellProps) {
  const reduce = useReduceMotion();
  const sel = useSharedValue(selected ? 1 : 0);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (reduce) {
      sel.value = selected ? 1 : 0;
      return;
    }
    sel.value = withTiming(selected ? 1 : 0, { duration: 220, easing: Easing.out(Easing.cubic) });
    if (selected) {
      pop.value = withSequence(
        withTiming(0.86, { duration: 70 }),
        withSpring(1, { damping: 7, stiffness: 260 })
      );
    }
  }, [selected, reduce, sel, pop]);

  const transparent = `${theme.primary}00`;
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(sel.value, [0, 1], [transparent, theme.primary]),
    transform: [{ scale: pop.value }],
  }));
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(sel.value, [0, 1], [theme.text, theme.primaryText]),
  }));

  return (
    <PressableScale style={styles.cellWrap} onPress={onPress} scaleTo={0.88}>
      <Animated.View
        style={[
          styles.cell,
          isToday && !selected && { borderWidth: 1.5, borderColor: theme.accent },
          boxStyle,
        ]}
      >
        <Animated.Text style={[styles.cellText, isToday && styles.cellToday, textStyle]}>
          {dayNumber}
        </Animated.Text>
        {taskCount > 0 && (
          <View
            style={[
              styles.dot,
              {
                backgroundColor: selected
                  ? theme.primaryText
                  : hasOpen
                    ? theme.accent
                    : theme.textMuted,
              },
            ]}
          />
        )}
      </Animated.View>
    </PressableScale>
  );
});

export default function HomeScreen() {
  const settings = useAppStore((s) => s.settings);
  const tasks = useAppStore((s) => s.tasks);
  const resolutions = useAppStore((s) => s.resolutions);
  const setTheme = useAppStore((s) => s.setTheme);
  const theme = getTheme(settings.active_theme);
  const reduce = useReduceMotion();

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selectedKey, setSelectedKey] = useState(() => toLocalDateKey(Date.now()));
  const todayKey = toLocalDateKey(Date.now());

  const grouped = useMemo(() => groupTasksByDateKey(tasks), [tasks]);
  const cells = useMemo(() => getMonthGrid(cursor.year, cursor.month), [cursor]);
  const selectedTasks = grouped[selectedKey] ?? [];

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const dateLine = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const openToday = (grouped[todayKey] ?? []).filter((t) => t.is_completed === 0).length;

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
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Animated.View entering={enterAnim(0, reduce)} style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.greeting, { color: theme.text }]} numberOfLines={1}>
              Hi, {settings.user_name || 'Friend'}
            </Text>
            <Text style={[styles.dateLine, { color: theme.textMuted }]}>
              {dateLine}
              {openToday > 0 ? `  ·  ${openToday} task${openToday === 1 ? '' : 's'} today` : ''}
            </Text>
          </View>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Switch mood theme, current ${THEMES[theme.id].label}`}
            style={[
              styles.moodPill,
              { backgroundColor: theme.surface, borderColor: theme.surfaceBorder },
            ]}
            onPress={cycleTheme}
          >
            <View style={[styles.moodDot, { backgroundColor: theme.accent }]} />
            <Text style={[styles.moodPillText, { color: theme.text }]}>
              {THEMES[theme.id].label}
            </Text>
          </PressableScale>
        </Animated.View>

        <Card index={1}>
          <View style={styles.calHeader}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              onPress={() => shiftMonth(-1)}
              style={[styles.navBtn, { backgroundColor: theme.chipBg }]}
            >
              <Text style={[styles.navBtnText, { color: theme.text }]}>‹</Text>
            </PressableScale>
            <Animated.Text
              key={monthLabel}
              entering={reduce ? undefined : FadeIn.duration(260)}
              style={[styles.calTitle, { color: theme.text }]}
            >
              {monthLabel}
            </Animated.Text>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Next month"
              onPress={() => shiftMonth(1)}
              style={[styles.navBtn, { backgroundColor: theme.chipBg }]}
            >
              <Text style={[styles.navBtnText, { color: theme.text }]}>›</Text>
            </PressableScale>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[styles.weekday, { color: theme.textMuted }]}>
                {w}
              </Text>
            ))}
          </View>

          <Animated.View
            key={`${cursor.year}-${cursor.month}`}
            entering={reduce ? undefined : FadeIn.duration(240)}
            style={styles.grid}
          >
            {cells.map((cell, idx) => {
              if (!cell.dateKey || cell.dayNumber == null) {
                return <View key={`blank-${idx}`} style={styles.cellWrap} />;
              }
              const dayTasks = grouped[cell.dateKey] ?? [];
              return (
                <DayCell
                  key={cell.dateKey}
                  dayNumber={cell.dayNumber}
                  selected={cell.dateKey === selectedKey}
                  isToday={cell.dateKey === todayKey}
                  taskCount={dayTasks.length}
                  hasOpen={dayTasks.some((t) => t.is_completed === 0)}
                  theme={theme}
                  onPress={() => setSelectedKey(cell.dateKey!)}
                />
              );
            })}
          </Animated.View>

          <View style={[styles.dayDetail, { borderTopColor: theme.surfaceBorder }]}>
            <SectionTitle>{selectedKey === todayKey ? 'Today' : selectedKey}</SectionTitle>
            {selectedTasks.length === 0 ? (
              <Animated.Text
                key={`empty-${selectedKey}`}
                entering={reduce ? undefined : FadeIn.duration(220)}
                style={[styles.muted, { color: theme.textMuted }]}
              >
                Nothing scheduled — a free day.
              </Animated.Text>
            ) : (
              selectedTasks.map((t, i) => (
                <Animated.View
                  key={`${selectedKey}-${t.id}`}
                  entering={reduce ? undefined : FadeIn.delay(i * 50).duration(240)}
                  exiting={reduce ? undefined : FadeOut.duration(120)}
                  style={styles.taskRow}
                >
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
                </Animated.View>
              ))
            )}
          </View>
        </Card>

        <Card index={2}>
          <SectionTitle>Active Resolutions</SectionTitle>
          {resolutions.length === 0 ? (
            <Text style={[styles.muted, { color: theme.textMuted }]}>
              No active resolutions yet.
            </Text>
          ) : (
            resolutions.map((r, i) => (
              <Reveal key={r.id} index={i + 3} list style={styles.taskRow}>
                <Text style={[styles.taskTitle, { color: theme.text }]}>{r.title}</Text>
                <Text style={[styles.taskTime, { color: theme.textMuted }]}>
                  {new Date(r.next_due_at).toLocaleDateString()}
                </Text>
              </Reveal>
            ))
          )}
        </Card>

        <Card index={3}>
          <DoraemonStage height={220} />
        </Card>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 116, gap: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  headerText: { flex: 1, gap: 2 },
  greeting: { fontFamily: 'Fredoka_600SemiBold', fontSize: 28 },
  dateLine: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12.5 },
  moodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  moodDot: { width: 9, height: 9, borderRadius: 5 },
  moodPillText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  calTitle: { fontFamily: 'Fredoka_500Medium', fontSize: 19 },
  navBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnText: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 22, lineHeight: 26 },
  weekRow: { flexDirection: 'row' },
  weekday: {
    width: '14.28%',
    textAlign: 'center',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cellWrap: { width: '14.28%', height: 46, alignItems: 'center', justifyContent: 'center' },
  cell: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  cellText: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  cellToday: { fontFamily: 'PlusJakartaSans_700Bold' },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  dayDetail: { borderTopWidth: 1, paddingTop: 12, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleDot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  muted: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13 },
  taskRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  taskTitle: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14, flex: 1 },
  taskDone: { textDecorationLine: 'line-through' },
  taskTime: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
});
