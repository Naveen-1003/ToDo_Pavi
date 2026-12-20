import { ReactNode, useEffect, useRef } from 'react';
import {
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeOutRight,
  LinearTransition,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';
import { withAlpha } from '../theme/colors';

/** True when the user enabled "Reduce Motion" in Settings. */
export function useReduceMotion(): boolean {
  return useAppStore((s) => s.settings.reduce_motion === '1');
}

/** Staggered spring entrance used for cards and list rows. */
export function enterAnim(index = 0, reduce = false) {
  if (reduce) return undefined;
  return FadeInDown.delay(Math.min(index, 8) * 55)
    .springify()
    .damping(17)
    .stiffness(150)
    .mass(0.9);
}

const LIST_LAYOUT = LinearTransition.springify().damping(20).stiffness(190);

/* -------------------------------------------------------------------------- */
/* PressableScale — spring press feedback for every tappable surface           */
/* -------------------------------------------------------------------------- */

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressStyle = StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);

interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: PressStyle;
  scaleTo?: number;
  children?: ReactNode;
}

export function PressableScale({
  style,
  scaleTo = 0.95,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: PressableScaleProps) {
  const reduce = useReduceMotion();
  const press = useSharedValue(0);

  const animStyle = useAnimatedStyle(() => ({
    opacity: 1 - press.value * 0.1,
    transform: [{ scale: 1 - press.value * (1 - scaleTo) }],
  }));

  const resolved = typeof style === 'function' ? style({ pressed: false }) : style;

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        if (!reduce) press.value = withTiming(1, { duration: 90, easing: Easing.out(Easing.quad) });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduce) press.value = withSpring(0, { damping: 11, stiffness: 240, mass: 0.7 });
        onPressOut?.(e);
      }}
      style={[resolved, animStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Reveal / Card — entrance + (optionally) list layout animation               */
/* -------------------------------------------------------------------------- */

interface RevealProps {
  index?: number;
  /** Animate re-ordering and removal (use for rows that come from data). */
  list?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function Reveal({ index = 0, list = false, style, children }: RevealProps) {
  const reduce = useReduceMotion();
  return (
    <Animated.View
      entering={enterAnim(index, reduce)}
      layout={list && !reduce ? LIST_LAYOUT : undefined}
      exiting={list && !reduce ? FadeOutRight.duration(200) : undefined}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

interface CardProps {
  index?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/** Themed surface card with a staggered entrance and a Doraemon "stitched pocket" edge. */
export function Card({ index = 0, style, children }: CardProps) {
  const themeId = useAppStore((s) => s.settings.active_theme);
  const theme = getTheme(themeId);
  return (
    <Reveal
      index={index}
      style={[
        cardStyles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.surfaceBorder,
          borderBottomColor: withAlpha(theme.primary, 0.3),
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={[cardStyles.stitch, { borderColor: withAlpha(theme.primary, 0.14) }]}
      />
      {children}
    </Reveal>
  );
}

const cardStyles = StyleSheet.create({
  card: { borderRadius: 24, padding: 18, gap: 12, borderWidth: 1.5, borderBottomWidth: 4 },
  stitch: {
    position: 'absolute',
    top: 5,
    left: 5,
    right: 5,
    bottom: 3,
    borderRadius: 19,
    borderWidth: 1.2,
    borderStyle: 'dashed',
  },
});

/* -------------------------------------------------------------------------- */
/* AnimatedChip — filter / theme chips that cross-fade between states          */
/* -------------------------------------------------------------------------- */

interface AnimatedChipProps {
  label: string;
  active: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  activeBg: string;
  inactiveBg: string;
  activeText: string;
  inactiveText: string;
  activeBorder?: string;
  inactiveBorder?: string;
  leading?: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

export function AnimatedChip({
  label,
  active,
  onPress,
  onLongPress,
  activeBg,
  inactiveBg,
  activeText,
  inactiveText,
  activeBorder = 'transparent',
  inactiveBorder = 'transparent',
  leading,
  style,
  textStyle,
  accessibilityLabel,
}: AnimatedChipProps) {
  const reduce = useReduceMotion();
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    progress.value = reduce
      ? active
        ? 1
        : 0
      : withTiming(active ? 1 : 0, { duration: 240, easing: Easing.out(Easing.cubic) });
  }, [active, reduce, progress]);

  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [inactiveBg, activeBg]),
    borderColor: interpolateColor(progress.value, [0, 1], [inactiveBorder, activeBorder]),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [inactiveText, activeText]),
  }));

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={0.93}
    >
      <Animated.View style={[chipStyles.chip, style, boxStyle]}>
        {leading}
        <Animated.Text style={[chipStyles.label, textStyle, labelStyle]}>{label}</Animated.Text>
      </Animated.View>
    </PressableScale>
  );
}

const chipStyles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  label: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
});

/* -------------------------------------------------------------------------- */
/* AnimatedCheckbox — springy fill + check pop                                  */
/* -------------------------------------------------------------------------- */

interface AnimatedCheckboxProps {
  checked: boolean;
  color: string;
  checkColor: string;
  size?: number;
}

export function AnimatedCheckbox({ checked, color, checkColor, size = 26 }: AnimatedCheckboxProps) {
  const reduce = useReduceMotion();
  const progress = useSharedValue(checked ? 1 : 0);
  const pop = useSharedValue(1);
  const first = useRef(true);

  useEffect(() => {
    if (reduce) {
      progress.value = checked ? 1 : 0;
      return;
    }
    progress.value = withSpring(checked ? 1 : 0, { damping: 13, stiffness: 220 });
    if (!first.current && checked) {
      pop.value = withSequence(
        withTiming(0.82, { duration: 90 }),
        withSpring(1, { damping: 7, stiffness: 260 })
      );
    }
    first.current = false;
  }, [checked, reduce, progress, pop]);

  const transparent = `${color}00`;
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [transparent, color]),
    transform: [{ scale: pop.value }],
  }));
  const tickStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value),
    transform: [{ scale: 0.3 + 0.7 * progress.value }, { rotate: `${(1 - progress.value) * -25}deg` }],
  }));

  return (
    <Animated.View
      style={[
        checkStyles.box,
        { width: size, height: size, borderRadius: size * 0.32, borderColor: color },
        boxStyle,
      ]}
    >
      <Animated.Text style={[checkStyles.tick, { color: checkColor, fontSize: size * 0.58 }, tickStyle]}>
        ✓
      </Animated.Text>
    </Animated.View>
  );
}

const checkStyles = StyleSheet.create({
  box: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tick: { fontWeight: '800', includeFontPadding: false },
});

/* -------------------------------------------------------------------------- */
/* FadeColorText — text whose colour eases between two values                  */
/* -------------------------------------------------------------------------- */

interface FadeColorTextProps {
  active: boolean;
  from: string;
  to: string;
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
  numberOfLines?: number;
}

export function FadeColorText({ active, from, to, style, children, numberOfLines }: FadeColorTextProps) {
  const reduce = useReduceMotion();
  const progress = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    progress.value = reduce ? (active ? 1 : 0) : withTiming(active ? 1 : 0, { duration: 280 });
  }, [active, reduce, progress]);
  const anim = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [from, to]),
  }));
  return (
    <Animated.Text numberOfLines={numberOfLines} style={[style, anim]}>
      {children}
    </Animated.Text>
  );
}
