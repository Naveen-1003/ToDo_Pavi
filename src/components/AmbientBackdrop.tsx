import { useEffect, useMemo, useState } from 'react';
import { AppState, Dimensions, StyleSheet, View } from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  Image as SkiaImage,
  Line,
  useImage,
} from '@shopify/react-native-skia';
import { useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';

const { width, height } = Dimensions.get('window');

const TREAT_SOURCES = [
  require('../../assets/treats/treat_1.png'),
  require('../../assets/treats/treat_2.png'),
  require('../../assets/treats/treat_3.png'),
  require('../../assets/treats/treat_4.png'),
  require('../../assets/treats/treat_5.png'),
  require('../../assets/treats/treat_6.png'),
];

interface ParticleSeed {
  x: number;
  y: number;
  speedY: number;
  speedX: number;
  size: number;
  phase: number;
  variant: number;
}

const MAX_TREATS = 18;
const MAX_ATMOSPHERE = 42; // Total ambient cap <= 60

export function AmbientBackdrop() {
  const themeId = useAppStore((s) => s.settings.active_theme);
  const reduceMotion = useAppStore((s) => s.settings.reduce_motion === '1');
  const theme = getTheme(themeId);

  const img1 = useImage(TREAT_SOURCES[0]);
  const img2 = useImage(TREAT_SOURCES[1]);
  const img3 = useImage(TREAT_SOURCES[2]);
  const img4 = useImage(TREAT_SOURCES[3]);
  const img5 = useImage(TREAT_SOURCES[4]);
  const img6 = useImage(TREAT_SOURCES[5]);
  const treatImgs = [img1, img2, img3, img4, img5, img6];

  const [isActive, setIsActive] = useState(AppState.currentState === 'active');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      setIsActive(next === 'active');
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (reduceMotion || !isActive) return;
    // ~30fps smooth ambient pacing keeps GPU/battery light across all phones
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, 33);
    return () => clearInterval(timer);
  }, [reduceMotion, isActive]);

  const seeds = useMemo<ParticleSeed[]>(() => {
    return Array.from({ length: MAX_ATMOSPHERE }).map((_, i) => ({
      x: ((i * 97) % 100) / 100 * width,
      y: ((i * 53) % 100) / 100 * height,
      speedY: 16 + (i % 5) * 9,
      speedX: ((i % 7) - 3) * 5,
      size: 36 + (i % 4) * 10,
      phase: i * 0.7,
      variant: i % 6,
    }));
  }, []);

  if (reduceMotion) return null;

  const t = tick * 0.033;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        {theme.particleMode === 'treats' &&
          seeds.slice(0, MAX_TREATS).map((p, i) => {
            const img = treatImgs[p.variant];
            if (!img) return null;
            const cy = ((p.y - t * p.speedY) % (height + 80) + (height + 80)) % (height + 80) - 40;
            const cx = p.x + Math.sin(t * 0.9 + p.phase) * 18;
            const rot = Math.sin(t * 0.8 + p.phase) * 0.14;
            return (
              <Group
                key={i}
                origin={{ x: cx + p.size / 2, y: cy + p.size / 2 }}
                transform={[{ rotate: rot }]}
                opacity={0.42}
              >
                <SkiaImage image={img} x={cx} y={cy} width={p.size} height={p.size} fit="contain" />
              </Group>
            );
          })}

        {theme.particleMode === 'joy' &&
          seeds.slice(0, 32).map((p, i) => {
            const cy = ((p.y - t * (p.speedY * 1.4)) % (height + 60) + (height + 60)) % (height + 60) - 30;
            const cx = p.x + Math.sin(t * 1.5 + p.phase) * 22;
            const color = theme.confettiColors[i % theme.confettiColors.length];
            return (
              <Circle
                key={i}
                cx={cx}
                cy={cy}
                r={3 + (i % 5)}
                color={color}
                opacity={0.45}
              />
            );
          })}

        {theme.particleMode === 'rain' && (
          <>
            {seeds.slice(0, 34).map((p, i) => {
              const cy = ((p.y + t * (p.speedY * 14)) % (height + 40)) - 20;
              const cx = ((p.x - t * 35) % width + width) % width;
              return (
                <Line
                  key={`rain-${i}`}
                  p1={{ x: cx, y: cy }}
                  p2={{ x: cx - 5, y: cy + 20 + (i % 3) * 8 }}
                  color="rgba(147, 197, 253, 0.34)"
                  strokeWidth={1.6}
                />
              );
            })}
            {seeds.slice(0, 6).map((p, i) => {
              const cycle = (t * 0.75 + p.phase) % 1;
              const rx = ((p.x + i * 47) % (width - 40)) + 20;
              const ry = height - 48 - (i % 3) * 26;
              return (
                <Circle
                  key={`rip-${i}`}
                  cx={rx}
                  cy={ry}
                  r={4 + cycle * 20}
                  color="rgba(147, 197, 253, 0.28)"
                  style="stroke"
                  strokeWidth={1.3}
                  opacity={(1 - cycle) * 0.45}
                />
              );
            })}
          </>
        )}

        {theme.particleMode === 'embers' &&
          seeds.slice(0, 34).map((p, i) => {
            const cy = ((p.y - t * (p.speedY * 2.2)) % (height + 40) + (height + 40)) % (height + 40) - 20;
            const cx = p.x + Math.sin(t * 2.2 + p.phase) * 16;
            const color = i % 2 === 0 ? '#F97316' : '#EF4444';
            return (
              <Circle
                key={i}
                cx={cx}
                cy={cy}
                r={2.2 + (i % 4)}
                color={color}
                opacity={0.48}
              />
            );
          })}

        {theme.particleMode === 'fireflies' &&
          seeds.slice(0, 28).map((p, i) => {
            const cx = p.x + Math.sin(t * 0.7 + p.phase) * 32;
            const cy = p.y + Math.cos(t * 0.5 + p.phase) * 24;
            const pulse = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.1 + p.phase));
            const color = i % 3 === 0 ? '#A78BFA' : '#5EEAD4';
            return <Circle key={i} cx={cx} cy={cy} r={3.5 + (i % 3)} color={color} opacity={pulse} />;
          })}
      </Canvas>
    </View>
  );
}
