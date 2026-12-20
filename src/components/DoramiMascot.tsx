import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import {
  Fit,
  RiveView,
  useRiveFile,
  useRiveNumber,
  useRiveTrigger,
  useViewModelInstance,
} from '@rive-app/react-native';
import { useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';
import { triggerMoodHaptic } from '../utils/soundPlayer';

const DORAMI_RIV = require('../../assets/rive/dorami.riv');

export type DoramiMood = 'happy' | 'worried' | 'cheer';

const MOOD_CODE: Record<DoramiMood, number> = {
  happy: 0,
  cheer: 1,
  worried: 2,
};

const INK = '#2B1D12';
const DORAMI_YELLOW = '#FFD21E';
const BOW_RED = '#E11D48';
const NOSE_PINK = '#F472B6';
const CHEEK_PINK = '#FDA4AF';
const COLLAR_BLUE = '#0EA5E9';
const BELL_GOLD = '#FBBF24';

/** Lightweight Dorami vector fallback shown briefly while the .riv loads. */
function DoramiFallback({ size, mood }: { size: number; mood: DoramiMood }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {/* two red ribbon ears behind head crown */}
      <Path d="M22 33 C17 15, 32 10, 44 23 Z" fill={BOW_RED} stroke={INK} strokeWidth={1.8} />
      <Path d="M78 33 C83 15, 68 10, 56 23 Z" fill={BOW_RED} stroke={INK} strokeWidth={1.8} />
      {/* yellow head & cream face */}
      <Ellipse cx={50} cy={49} rx={30} ry={28} fill={DORAMI_YELLOW} stroke={INK} strokeWidth={2.2} />
      <Ellipse cx={50} cy={52} rx={24} ry={22} fill="#FFFDF5" stroke={INK} strokeWidth={1.6} />
      {/* soft cheeks */}
      <Ellipse cx={33} cy={57} rx={4.5} ry={3} fill={CHEEK_PINK} opacity={0.65} />
      <Ellipse cx={67} cy={57} rx={4.5} ry={3} fill={CHEEK_PINK} opacity={0.65} />
      {/* eyes & upper eyelid arcs */}
      {mood === 'cheer' ? (
        <>
          <Path d="M35 44 Q41 37 47 44" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          <Path d="M53 44 Q59 37 65 44" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <Path d="M36 31 Q41 28 46 31" stroke={INK} strokeWidth={1.5} strokeLinecap="round" fill="none" />
          <Path d="M54 31 Q59 28 64 31" stroke={INK} strokeWidth={1.5} strokeLinecap="round" fill="none" />
          <Ellipse cx={41} cy={43} rx={5.8} ry={7.5} fill="#FFFFFF" stroke={INK} strokeWidth={1.8} />
          <Ellipse cx={59} cy={43} rx={5.8} ry={7.5} fill="#FFFFFF" stroke={INK} strokeWidth={1.8} />
          <Circle cx={42.2} cy={44} r={2.6} fill={INK} />
          <Circle cx={57.8} cy={44} r={2.6} fill={INK} />
        </>
      )}
      {mood === 'worried' && (
        <>
          <Path d="M35 34 L46 31" stroke={INK} strokeWidth={2} strokeLinecap="round" />
          <Path d="M65 34 L54 31" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        </>
      )}
      {/* curved muzzle arc, pink oval nose & mouth */}
      <Path d="M44 48 Q50 45.5 56 48" stroke={INK} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      <Ellipse cx={50} cy={51} rx={3.6} ry={2.4} fill={NOSE_PINK} stroke={INK} strokeWidth={1.4} />
      {mood === 'worried' ? (
        <Path d="M41 64 Q50 58 59 64" stroke={INK} strokeWidth={2} strokeLinecap="round" fill="none" />
      ) : (
        <Path d="M39 58 Q50 67 61 58" stroke={INK} strokeWidth={2} strokeLinecap="round" fill="none" />
      )}
      {/* blue collar & golden bell */}
      <Rect x={32} y={74} width={36} height={7} rx={3.5} fill={COLLAR_BLUE} stroke={INK} strokeWidth={1.8} />
      <Circle cx={50} cy={83} r={5.5} fill={BELL_GOLD} stroke={INK} strokeWidth={1.6} />
    </Svg>
  );
}

export interface DoramiMascotProps {
  size?: number;
  mood?: DoramiMood;
  animate?: boolean;
  interactive?: boolean;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Interactive Rive-animated Dorami companion used across modals, empty states, and onboarding.
 */
export function DoramiMascot({
  size = 96,
  mood = 'happy',
  animate = true,
  interactive = false,
  paused = false,
  style,
}: DoramiMascotProps) {
  const settings = useAppStore((s) => s.settings);
  const reduceMotion = settings.reduce_motion === '1';
  const theme = getTheme(settings.active_theme);

  const [isActive, setIsActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      setIsActive(next === 'active');
    });
    return () => sub.remove();
  }, []);

  const initialMood = MOOD_CODE[mood] ?? 0;
  const { riveFile } = useRiveFile(DORAMI_RIV);
  const { instance } = useViewModelInstance(riveFile, {
    async: true,
    onInit: (vmi) => {
      vmi.numberProperty('mood')?.set(initialMood);
    },
  });
  const { setValue: setMood } = useRiveNumber('mood', instance);
  const { trigger: fireTap } = useRiveTrigger('tap', instance);

  // Keep latest setters in refs so effect dependencies don't re-trigger on value updates.
  const setMoodRef = useRef(setMood);
  setMoodRef.current = setMood;
  const fireTapRef = useRef(fireTap);
  fireTapRef.current = fireTap;

  useEffect(() => {
    if (!instance) return;
    setMoodRef.current(MOOD_CODE[mood] ?? 0);
  }, [instance, mood]);

  const pressScale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const handleTap = () => {
    if (!interactive) return;
    triggerMoodHaptic(theme.id);
    if (!reduceMotion) {
      pressScale.value = withSequence(
        withTiming(0.93, { duration: 60 }),
        withSpring(1, theme.spring)
      );
    }
    if (instance) {
      fireTapRef.current();
    }
  };

  const isPaused = reduceMotion || !animate || paused || !isActive;

  const content = (
    <Animated.View style={[{ width: size, height: size }, animStyle, style]}>
      {riveFile && instance ? (
        <Animated.View
          entering={reduceMotion ? undefined : FadeIn.duration(220)}
          style={styles.fill}
          pointerEvents="none"
        >
          <RiveView
            file={riveFile}
            artboardName="Dorami"
            stateMachineName="State Machine 1"
            dataBind={instance}
            fit={Fit.Contain}
            autoPlay
            paused={isPaused}
            style={styles.fill}
          />
        </Animated.View>
      ) : (
        <View style={styles.fallback} pointerEvents="none">
          <DoramiFallback size={size} mood={mood} />
        </View>
      )}
    </Animated.View>
  );

  if (!interactive) {
    return content;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Dorami companion"
      onPress={handleTap}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
