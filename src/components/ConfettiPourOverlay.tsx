import { useEffect, useMemo, useState } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { Canvas, Circle, Group, RoundedRect } from '@shopify/react-native-skia';
import { useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';

const { width, height } = Dimensions.get('window');
const CONFETTI_CAP = 140;
const POUR_DURATION_MS = 2400;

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
}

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
  const [elapsed, setElapsed] = useState(0);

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
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, burstId, theme.confettiColors]);

  useEffect(() => {
    if (burstId === 0 || reduceMotion) return;
    setActive(true);
    setElapsed(0);

    const start = Date.now();
    let rafId = 0;
    const step = () => {
      const dt = Date.now() - start;
      if (dt >= POUR_DURATION_MS) {
        setActive(false);
      } else {
        setElapsed(dt / 1000);
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);

    return () => cancelAnimationFrame(rafId);
  }, [burstId, reduceMotion]);

  if (!active || reduceMotion) return null;

  const fadeOut = elapsed > 1.9 ? Math.max(0, 1 - (elapsed - 1.9) / 0.5) : 1;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        {pieces.map((p, i) => {
          const cx = p.x + p.vx * elapsed + Math.sin(elapsed * 4.5 + p.flutterPhase) * p.swayAmp;
          const cy = p.y0 + p.vy * elapsed + 75 * elapsed * elapsed;
          if (cy < -35 || cy > height + 35) return null;
          if (p.isCircle) {
            return (
              <Circle
                key={i}
                cx={cx}
                cy={cy}
                r={p.size * 0.55}
                color={p.color}
                opacity={fadeOut}
              />
            );
          }
          const rot = elapsed * p.spinSpeed + p.flutterPhase;
          const flutter = 0.35 + 0.65 * Math.abs(Math.cos(elapsed * 6 + p.flutterPhase));
          const w = p.size;
          const h = p.size * 1.45;
          return (
            <Group
              key={i}
              origin={{ x: cx + w / 2, y: cy + h / 2 }}
              transform={[{ rotate: rot }, { scaleX: flutter }]}
              opacity={fadeOut}
            >
              <RoundedRect x={cx} y={cy} width={w} height={h} r={2} color={p.color} />
            </Group>
          );
        })}
      </Canvas>
    </View>
  );
}
