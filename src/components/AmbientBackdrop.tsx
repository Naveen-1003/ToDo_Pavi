import { memo, useEffect, useMemo, useState } from 'react';
import { AppState, Dimensions, StyleSheet, View } from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  Image as SkiaImage,
  Line,
  SkImage,
  useImage,
} from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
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

/*
 * Every particle below computes its own position from one shared clock (`t`, seconds) inside a
 * derived value, so the animation runs entirely on the UI thread: no React re-render per frame.
 * NOTE: derived-value bodies are worklets; keep them to plain maths on captured numbers.
 */

interface ParticleProps {
  p: ParticleSeed;
  t: SharedValue<number>;
}

const Treat = memo(function Treat({ p, t, image }: ParticleProps & { image: SkImage }) {
  const transform = useDerivedValue(() => {
    const tt = t.value;
    const span = height + 80;
    const cy = ((((p.y - tt * p.speedY) % span) + span) % span) - 40;
    const cx = p.x + Math.sin(tt * 0.9 + p.phase) * 18;
    return [
      { translateX: cx + p.size / 2 },
      { translateY: cy + p.size / 2 },
      { rotate: Math.sin(tt * 0.8 + p.phase) * 0.14 },
    ];
  });
  return (
    <Group transform={transform} opacity={0.42}>
      <SkiaImage
        image={image}
        x={-p.size / 2}
        y={-p.size / 2}
        width={p.size}
        height={p.size}
        fit="contain"
      />
    </Group>
  );
});

const Sparkle = memo(function Sparkle({
  p,
  t,
  i,
  color,
}: ParticleProps & { i: number; color: string }) {
  const cx = useDerivedValue(() => p.x + Math.sin(t.value * 1.5 + p.phase) * 22);
  const cy = useDerivedValue(() => {
    const span = height + 60;
    return ((((p.y - t.value * (p.speedY * 1.4)) % span) + span) % span) - 30;
  });
  return <Circle cx={cx} cy={cy} r={3 + (i % 5)} color={color} opacity={0.45} />;
});

const RainDrop = memo(function RainDrop({ p, t, i }: ParticleProps & { i: number }) {
  const len = 20 + (i % 3) * 8;
  const p1 = useDerivedValue(() => {
    const cy = ((p.y + t.value * (p.speedY * 14)) % (height + 40)) - 20;
    const cx = (((p.x - t.value * 35) % width) + width) % width;
    return { x: cx, y: cy };
  });
  const p2 = useDerivedValue(() => ({ x: p1.value.x - 5, y: p1.value.y + len }));
  return <Line p1={p1} p2={p2} color="rgba(147, 197, 253, 0.34)" strokeWidth={1.6} />;
});

const Ripple = memo(function Ripple({ p, t, i }: ParticleProps & { i: number }) {
  const rx = ((p.x + i * 47) % (width - 40)) + 20;
  const ry = height - 48 - (i % 3) * 26;
  const cycle = useDerivedValue(() => (t.value * 0.75 + p.phase) % 1);
  const r = useDerivedValue(() => 4 + cycle.value * 20);
  const opacity = useDerivedValue(() => (1 - cycle.value) * 0.45);
  return (
    <Circle
      cx={rx}
      cy={ry}
      r={r}
      color="rgba(147, 197, 253, 0.28)"
      style="stroke"
      strokeWidth={1.3}
      opacity={opacity}
    />
  );
});

const Ember = memo(function Ember({ p, t, i }: ParticleProps & { i: number }) {
  const cx = useDerivedValue(() => p.x + Math.sin(t.value * 2.2 + p.phase) * 16);
  const cy = useDerivedValue(() => {
    const span = height + 40;
    return ((((p.y - t.value * (p.speedY * 2.2)) % span) + span) % span) - 20;
  });
  return (
    <Circle
      cx={cx}
      cy={cy}
      r={2.2 + (i % 4)}
      color={i % 2 === 0 ? '#F97316' : '#EF4444'}
      opacity={0.48}
    />
  );
});

const Firefly = memo(function Firefly({ p, t, i }: ParticleProps & { i: number }) {
  const cx = useDerivedValue(() => p.x + Math.sin(t.value * 0.7 + p.phase) * 32);
  const cy = useDerivedValue(() => p.y + Math.cos(t.value * 0.5 + p.phase) * 24);
  const opacity = useDerivedValue(() => 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t.value * 2.1 + p.phase)));
  return (
    <Circle
      cx={cx}
      cy={cy}
      r={3.5 + (i % 3)}
      color={i % 3 === 0 ? '#A78BFA' : '#5EEAD4'}
      opacity={opacity}
    />
  );
});

export function AmbientBackdrop({ paused = false }: { paused?: boolean }) {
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

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      setIsActive(next === 'active');
    });
    return () => sub.remove();
  }, []);

  // Shared clock in seconds. Only advances while visible, focused and the app is foregrounded.
  const t = useSharedValue(0);
  const frame = useFrameCallback((info) => {
    'worklet';
    t.value += Math.min(info.timeSincePreviousFrame ?? 16, 64) / 1000;
  }, false);

  const running = !reduceMotion && isActive && !paused;
  useEffect(() => {
    frame.setActive(running);
    return () => frame.setActive(false);
  }, [running, frame]);

  const seeds = useMemo<ParticleSeed[]>(() => {
    return Array.from({ length: MAX_ATMOSPHERE }).map((_, i) => ({
      x: (((i * 97) % 100) / 100) * width,
      y: (((i * 53) % 100) / 100) * height,
      speedY: 16 + (i % 5) * 9,
      speedX: ((i % 7) - 3) * 5,
      size: 36 + (i % 4) * 10,
      phase: i * 0.7,
      variant: i % 6,
    }));
  }, []);

  if (reduceMotion) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        {theme.particleMode === 'treats' &&
          seeds.slice(0, MAX_TREATS).map((p, i) => {
            const img = treatImgs[p.variant];
            if (!img) return null;
            return <Treat key={i} p={p} t={t} image={img} />;
          })}

        {theme.particleMode === 'joy' &&
          seeds
            .slice(0, 32)
            .map((p, i) => (
              <Sparkle
                key={i}
                p={p}
                t={t}
                i={i}
                color={theme.confettiColors[i % theme.confettiColors.length]}
              />
            ))}

        {theme.particleMode === 'rain' && (
          <>
            {seeds.slice(0, 34).map((p, i) => (
              <RainDrop key={`rain-${i}`} p={p} t={t} i={i} />
            ))}
            {seeds.slice(0, 6).map((p, i) => (
              <Ripple key={`rip-${i}`} p={p} t={t} i={i} />
            ))}
          </>
        )}

        {theme.particleMode === 'embers' &&
          seeds.slice(0, 34).map((p, i) => <Ember key={i} p={p} t={t} i={i} />)}

        {theme.particleMode === 'fireflies' &&
          seeds.slice(0, 28).map((p, i) => <Firefly key={i} p={p} t={t} i={i} />)}
      </Canvas>
    </View>
  );
}
