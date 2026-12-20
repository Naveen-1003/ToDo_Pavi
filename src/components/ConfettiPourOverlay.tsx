import { memo, useEffect, useMemo, useState } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { Canvas, Circle, Group, RoundedRect } from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';

const { width, height } = Dimensions.get('window');
const CONFETTI_CAP = 140;
const POUR_DURATION_MS = 2400;
const BELL_GOLD = '#FBBF24';

interface ConfettiPiece {
  x: number;
  y0: number;
  vx: number;
  vy: number;
  size: number;
  spinSpeed: number;
  flutterPhase: number;
  swayAmp: number;
  color: string;
  isCircle: boolean;
  isBell: boolean;
}

/*
 * Each piece is positioned by a derived value that reads one shared clock (`elapsed`, seconds),
 * so the whole pour runs on the UI thread without a React re-render per frame.
 * Derived-value bodies are worklets: keep them to plain maths on captured numbers.
 */
const Piece = memo(function Piece({ p, elapsed }: { p: ConfettiPiece; elapsed: SharedValue<number> }) {
  const transform = useDerivedValue(() => {
    const e = elapsed.value;
    const cx = p.x + p.vx * e + Math.sin(e * 4.5 + p.flutterPhase) * p.swayAmp;
    const cy = p.y0 + p.vy * e + 75 * e * e;
    const flutter = 0.35 + 0.65 * Math.abs(Math.cos(e * 6 + p.flutterPhase));
    return [
      { translateX: cx },
      { translateY: cy },
      { rotate: e * p.spinSpeed + p.flutterPhase },
      { scaleX: flutter },
    ];
  });
  const opacity = useDerivedValue(() => {
    const e = elapsed.value;
    return e > 1.9 ? Math.max(0, 1 - (e - 1.9) / 0.5) : 1;
  });

  if (p.isCircle || p.isBell) {
    return (
      <Group transform={transform} opacity={opacity}>
        <Circle cx={0} cy={0} r={p.size * (p.isBell ? 0.7 : 0.55)} color={p.isBell ? BELL_GOLD : p.color} />
      </Group>
    );
  }
  const w = p.size;
  const h = p.size * 1.45;
  return (
    <Group transform={transform} opacity={opacity}>
      <RoundedRect x={-w / 2} y={-h / 2} width={w} height={h} r={2} color={p.color} />
    </Group>
  );
});

/**
 * Root-level Skia confetti pour overlay mounted ONLY during active celebrations.
 * Touches pass straight through (pointerEvents="none").
 */
export function ConfettiPourOverlay() {
  const burstId = useAppStore((s) => s.celebrationNonce);
  const themeId = useAppStore((s) => s.settings.active_theme);
  const reduceMotion = useAppStore((s) => s.settings.reduce_motion === '1');
  const theme = getTheme(themeId);

  const [active, setActive] = useState(false);
  const elapsed = useSharedValue(0);
  const frame = useFrameCallback((info) => {
    'worklet';
    elapsed.value += Math.min(info.timeSincePreviousFrame ?? 16, 64) / 1000;
  }, false);

  const pieces = useMemo<ConfettiPiece[]>(() => {
    if (!active) return [];
    return Array.from({ length: CONFETTI_CAP }).map((_, i) => ({
      x: Math.random() * width,
      y0: -20 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 95,
      vy: 230 + Math.random() * 260,
      size: 6 + (i % 6),
      spinSpeed: (i % 2 === 0 ? 1 : -1) * (2.5 + (i % 4) * 1.4),
      flutterPhase: i * 0.63,
      swayAmp: 12 + (i % 5) * 4,
      color: theme.confettiColors[i % theme.confettiColors.length],
      isCircle: i % 4 === 0,
      // a sprinkle of golden Doraemon bells in the pour
      isBell: i % 11 === 5,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, burstId, theme.confettiColors]);

  useEffect(() => {
    if (burstId === 0 || reduceMotion) return;
    elapsed.value = 0;
    setActive(true);
    frame.setActive(true);
    const timer = setTimeout(() => {
      frame.setActive(false);
      setActive(false);
    }, POUR_DURATION_MS);
    return () => {
      clearTimeout(timer);
      frame.setActive(false);
    };
  }, [burstId, reduceMotion, elapsed, frame]);

  if (!active || reduceMotion) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        {pieces.map((p, i) => (
          <Piece key={`${burstId}-${i}`} p={p} elapsed={elapsed} />
        ))}
      </Canvas>
    </View>
  );
}
