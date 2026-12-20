import { ReactNode, useEffect, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';
import { useAppStore } from '../store/useAppStore';
import { getTheme, ThemeTokens } from '../theme/themes';
import { readableOn, withAlpha } from '../theme/colors';
import { PressableScale } from './motion';

export { readableOn, withAlpha };

/* -------------------------------------------------------------------------- */
/* Small colour helpers (theme palette in, palette-friendly colours out)       */
/* -------------------------------------------------------------------------- */

const INK = '#1F1A24';
const BELL_GOLD = '#FBBF24';
const BELL_EDGE = '#B45309';

function useThemeAndMotion(): { theme: ThemeTokens; reduce: boolean } {
  const themeId = useAppStore((s) => s.settings.active_theme);
  const reduce = useAppStore((s) => s.settings.reduce_motion === '1');
  return { theme: getTheme(themeId), reduce };
}

/* -------------------------------------------------------------------------- */
/* DoraBell — Doraemon's golden collar bell, with a pendulum swing             */
/* -------------------------------------------------------------------------- */

interface DoraBellProps {
  size?: number;
  /** Swing like a pendulum when mounted. */
  swing?: boolean;
  /** Delay (ms) before the swing starts. */
  delay?: number;
}

export function DoraBell({ size = 30, swing = true, delay = 0 }: DoraBellProps) {
  const reduce = useAppStore((s) => s.settings.reduce_motion === '1');
  const rot = useSharedValue(0);
  const h = size * 1.1;

  useEffect(() => {
    if (!swing || reduce) return;
    rot.value = 24;
    rot.value = withDelay(delay, withSpring(0, { damping: 3.6, stiffness: 70, mass: 0.7 }));
    return () => cancelAnimation(rot);
  }, [swing, reduce, delay, rot]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -h / 2 }, { rotate: `${rot.value}deg` }, { translateY: h / 2 }],
  }));

  return (
    <Animated.View style={[{ width: size, height: h }, style]}>
      <Svg width={size} height={h} viewBox="0 0 40 44">
        <Circle cx={20} cy={4.5} r={3.2} stroke={BELL_EDGE} strokeWidth={1.6} fill="none" />
        <Circle cx={20} cy={24} r={16} fill={BELL_GOLD} stroke={BELL_EDGE} strokeWidth={1.8} />
        <Path d="M8.5 26.5h23" stroke={BELL_EDGE} strokeWidth={1.8} strokeLinecap="round" />
        <Circle cx={20} cy={31} r={2.8} fill={BELL_EDGE} />
        <Path
          d="M10.5 17.5c1.8-3.4 4.6-5.2 8-5.6"
          stroke="#FFFFFF"
          strokeOpacity={0.75}
          strokeWidth={2.2}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* DoraFace — the round Doraemon face (themed), blinks and bobs gently         */
/* -------------------------------------------------------------------------- */

export type DoraMood = 'happy' | 'worried' | 'cheer';

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

interface DoraFaceProps {
  size?: number;
  mood?: DoraMood;
  /** Entrance pop + idle bob + blink. */
  animate?: boolean;
  /** Entrance delay in ms. */
  delay?: number;
  style?: StyleProp<ViewStyle>;
}

export function DoraFace({ size = 72, mood = 'happy', animate = true, delay = 0, style }: DoraFaceProps) {
  const { theme, reduce } = useThemeAndMotion();
  const live = animate && !reduce;
  const pop = useSharedValue(live ? 0 : 1);
  const bob = useSharedValue(0);
  const blink = useSharedValue(1);

  useEffect(() => {
    if (!live) {
      pop.value = 1;
      bob.value = 0;
      blink.value = 1;
      return;
    }
    pop.value = 0;
    pop.value = withDelay(delay, withSpring(1, { damping: 8, stiffness: 150, mass: 0.8 }));
    bob.value = withDelay(
      delay + 500,
      withRepeat(
        withSequence(
          withTiming(-3, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) })
        ),
        -1
      )
    );
    blink.value = withDelay(
      delay + 1400,
      withRepeat(
        withSequence(
          withDelay(2600, withTiming(0.08, { duration: 80 })),
          withTiming(1, { duration: 120 })
        ),
        -1
      )
    );
    return () => {
      cancelAnimation(pop);
      cancelAnimation(bob);
      cancelAnimation(blink);
    };
  }, [live, delay, pop, bob, blink]);

  const wrapStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.value * 1.6),
    transform: [
      { translateY: bob.value + (1 - pop.value) * 16 },
      { scale: 0.45 + 0.55 * pop.value },
      { rotate: `${(1 - pop.value) * -12}deg` },
    ],
  }));

  const eyeL = useAnimatedProps(() => ({ ry: 11 * blink.value }));
  const eyeR = useAnimatedProps(() => ({ ry: 11 * blink.value }));
  const pupilL = useAnimatedProps(() => ({ ry: 3.4 * blink.value }));
  const pupilR = useAnimatedProps(() => ({ ry: 3.4 * blink.value }));

  const happyEyes = mood !== 'cheer';

  return (
    <Animated.View style={[{ width: size, height: size * 1.08 }, wrapStyle, style]}>
      <Svg width={size} height={size * 1.08} viewBox="0 0 100 108">
        {/* collar */}
        <Rect x={18} y={88} width={64} height={11} rx={5.5} fill={theme.accent} stroke={INK} strokeWidth={2} />
        {/* head + face */}
        <Circle cx={50} cy={48} r={44} fill={theme.primary} stroke={INK} strokeWidth={2.5} />
        <Ellipse cx={50} cy={58} rx={35} ry={32} fill="#FFFFFF" stroke={INK} strokeWidth={2} />

        {/* eyes */}
        {happyEyes ? (
          <>
            <AnimatedEllipse cx={40} cy={27} rx={9.5} fill="#FFFFFF" stroke={INK} strokeWidth={2} animatedProps={eyeL} />
            <AnimatedEllipse cx={60} cy={27} rx={9.5} fill="#FFFFFF" stroke={INK} strokeWidth={2} animatedProps={eyeR} />
            <AnimatedEllipse cx={43.5} cy={30} rx={3.2} fill={INK} animatedProps={pupilL} />
            <AnimatedEllipse cx={56.5} cy={30} rx={3.2} fill={INK} animatedProps={pupilR} />
          </>
        ) : (
          <>
            <Path d="M30 29 Q40 17 50 29" stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none" />
            <Path d="M50 29 Q60 17 70 29" stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none" />
          </>
        )}

        {mood === 'worried' && (
          <>
            <Path d="M30 12 L48 17" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
            <Path d="M70 12 L52 17" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
          </>
        )}

        {/* nose */}
        <Circle cx={50} cy={44} r={6} fill={theme.accent} stroke={INK} strokeWidth={2} />
        <Circle cx={48} cy={42} r={1.7} fill="#FFFFFF" fillOpacity={0.85} />

        {/* mouth */}
        <Line x1={50} y1={50} x2={50} y2={64} stroke={INK} strokeWidth={2} strokeLinecap="round" />
        {mood === 'worried' ? (
          <Path d="M34 76 Q50 62 66 76" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        ) : mood === 'cheer' ? (
          <>
            <Path d="M29 61 Q50 96 71 61 Z" fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
            <Path d="M40 76 Q50 70 60 76 Q50 86 40 76 Z" fill={theme.accent} />
          </>
        ) : (
          <Path d="M27 62 Q50 90 73 62" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        )}

        {/* whiskers */}
        <Path d="M19 52 L3 47 M18 60 L1 60 M19 68 L3 73" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        <Path d="M81 52 L97 47 M82 60 L99 60 M81 68 L97 73" stroke={INK} strokeWidth={2} strokeLinecap="round" />

        {/* bell */}
        <Circle cx={50} cy={99} r={7} fill={BELL_GOLD} stroke={BELL_EDGE} strokeWidth={1.8} />
        <Path d="M44 100.5h12" stroke={BELL_EDGE} strokeWidth={1.4} strokeLinecap="round" />
        <Circle cx={50} cy={103} r={1.3} fill={BELL_EDGE} />
      </Svg>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* CollarHeader — collar strap with a swinging bell, used to crown sheets      */
/* -------------------------------------------------------------------------- */

export function CollarHeader({ delay = 120 }: { delay?: number }) {
  const { theme } = useThemeAndMotion();
  return (
    <View pointerEvents="none" style={collarStyles.wrap}>
      <View
        style={[
          collarStyles.strap,
          { backgroundColor: theme.accent, borderColor: withAlpha(INK, 0.85) },
        ]}
      >
        <View style={collarStyles.strapShine} />
      </View>
      <View style={collarStyles.bell}>
        <DoraBell size={30} delay={delay} />
      </View>
    </View>
  );
}

const collarStyles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: -9,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  strap: {
    width: 148,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    overflow: 'hidden',
  },
  strapShine: {
    height: 4,
    marginTop: 1.5,
    marginHorizontal: 8,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  bell: { marginTop: -3 },
});

/* -------------------------------------------------------------------------- */
/* DoraButton — chunky, tactile "gadget" button                                */
/* -------------------------------------------------------------------------- */

interface DoraButtonProps {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  flex?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function DoraButton({
  label,
  onPress,
  variant = 'primary',
  flex = false,
  disabled = false,
  accessibilityLabel,
  style,
}: DoraButtonProps) {
  const { theme } = useThemeAndMotion();
  const bg =
    variant === 'primary' ? theme.primary : variant === 'danger' ? theme.danger : theme.chipBg;
  // Primary keeps the palette's own text colour; only the danger red needs a computed one.
  const fg = variant === 'ghost' ? theme.text : variant === 'primary' ? theme.primaryText : readableOn(bg);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      scaleTo={0.95}
      style={[
        buttonStyles.btn,
        flex && buttonStyles.flex,
        {
          backgroundColor: bg,
          borderColor: variant === 'ghost' ? theme.surfaceBorder : withAlpha(INK, 0.0),
          borderBottomColor: variant === 'ghost' ? theme.surfaceBorder : 'rgba(0,0,0,0.26)',
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      <Text style={[buttonStyles.label, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** Cancel / Confirm button pair with consistent sizing. */
export function DoraActions({
  cancelLabel = 'Cancel',
  confirmLabel = 'Save',
  onCancel,
  onConfirm,
  destructive = false,
}: {
  cancelLabel?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
  destructive?: boolean;
}) {
  return (
    <View style={buttonStyles.row}>
      <DoraButton label={cancelLabel} variant="ghost" flex onPress={onCancel} />
      <DoraButton
        label={confirmLabel}
        variant={destructive ? 'danger' : 'primary'}
        flex
        onPress={onConfirm}
      />
    </View>
  );
}

const buttonStyles = StyleSheet.create({
  btn: {
    minHeight: 50,
    borderRadius: 16,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  label: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
});

/* -------------------------------------------------------------------------- */
/* DoraInput — text field whose border + glow ease in on focus                 */
/* -------------------------------------------------------------------------- */

interface DoraInputProps extends TextInputProps {
  error?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

export function DoraInput({ error = false, containerStyle, style, onFocus, onBlur, ...rest }: DoraInputProps) {
  const { theme, reduce } = useThemeAndMotion();
  const focus = useSharedValue(0);

  const boxStyle = useAnimatedStyle(() => ({
    borderColor: error
      ? theme.danger
      : interpolateColor(focus.value, [0, 1], [theme.surfaceBorder, theme.accent]),
    transform: [{ scale: 1 + focus.value * 0.012 }],
  }));

  const setFocus = (v: number) => {
    focus.value = reduce ? v : withTiming(v, { duration: 180, easing: Easing.out(Easing.cubic) });
  };

  return (
    <Animated.View
      style={[
        inputStyles.box,
        { backgroundColor: theme.chipBg },
        boxStyle,
        containerStyle,
      ]}
    >
      <TextInput
        {...rest}
        placeholderTextColor={theme.textMuted}
        selectionColor={theme.accent}
        onFocus={(e) => {
          setFocus(1);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(0);
          onBlur?.(e);
        }}
        style={[inputStyles.input, { color: theme.text }, style]}
      />
    </Animated.View>
  );
}

const inputStyles = StyleSheet.create({
  box: { borderWidth: 1.5, borderRadius: 14 },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 15,
  },
});

/* -------------------------------------------------------------------------- */
/* SectionTitle — heading with a mini bell                                     */
/* -------------------------------------------------------------------------- */

export function SectionTitle({ children }: { children: ReactNode }) {
  const { theme } = useThemeAndMotion();
  return (
    <View style={sectionStyles.row}>
      <DoraBell size={18} swing={false} />
      <Text style={[sectionStyles.title, { color: theme.text }]}>{children}</Text>
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
});

/* -------------------------------------------------------------------------- */
/* EmptyState — Doraemon peeks out when a list is empty                        */
/* -------------------------------------------------------------------------- */

export function EmptyState({
  title,
  message,
  mood = 'happy',
}: {
  title: string;
  message: string;
  mood?: DoraMood;
}) {
  const { theme } = useThemeAndMotion();
  // Only the first paint animates; avoids replaying when filters flip lists.
  const [delay] = useState(100);
  return (
    <View style={emptyStyles.wrap}>
      <DoraFace size={78} mood={mood} delay={delay} />
      <Text style={[emptyStyles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[emptyStyles.text, { color: theme.textMuted }]}>{message}</Text>
    </View>
  );
}

const emptyStyles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6, paddingVertical: 10 },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 19, marginTop: 6 },
  text: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 260,
  },
});
