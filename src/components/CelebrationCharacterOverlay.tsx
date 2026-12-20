import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';
import { withAlpha } from '../theme/colors';
import { CollarHeader, DoraBell } from './doraemon';
import { DoraemonStage } from './DoraemonStage';

/**
 * Root-level celebration overlay that springs in when triggered, plays
 * Doraemon's reaction, and glides out cleanly after ~2.5s.
 */
export function CelebrationCharacterOverlay() {
  const celebrationNonce = useAppStore((s) => s.celebrationNonce);
  const lastReaction = useAppStore((s) => s.lastReaction);
  const settings = useAppStore((s) => s.settings);
  const reduceMotion = settings.reduce_motion === '1';
  const theme = getTheme(settings.active_theme);

  const [visible, setVisible] = useState(false);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (celebrationNonce === 0) return;
    setVisible(true);
    if (reduceMotion) {
      progress.value = 1;
    } else {
      progress.value = 0;
      progress.value = withSpring(1, { damping: 10, stiffness: 160, mass: 0.9 });
    }

    const exitTimer = setTimeout(() => {
      if (reduceMotion) {
        progress.value = 0;
      } else {
        progress.value = withTiming(0, { duration: 240 });
      }
    }, 2250);

    const unmountTimer = setTimeout(() => setVisible(false), 2550);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(unmountTimer);
    };
  }, [celebrationNonce, reduceMotion, progress]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, progress.value * 1.5)),
    transform: [
      { translateY: (1 - progress.value) * 70 },
      { scale: 0.8 + 0.2 * progress.value },
      { rotate: `${(1 - Math.min(1, progress.value)) * 4}deg` },
    ],
  }));

  const message =
    lastReaction === 'res_yes' ? 'Keep it up!' : 'Awesome job! Task complete!';

  if (!visible) return null;

  return (
    <View style={styles.overlay} pointerEvents="none">
      <Animated.View
        style={[
          styles.card,
          cardStyle,
          {
            backgroundColor: theme.dialogBg,
            borderColor: withAlpha(theme.primary, 0.5),
          },
        ]}
      >
        <View
          pointerEvents="none"
          style={[styles.stitch, { borderColor: withAlpha(theme.primary, 0.2) }]}
        />
        <CollarHeader key={celebrationNonce} delay={200} />
        <Text style={[styles.title, { color: theme.text }]}>{message}</Text>
        <DoraemonStage
          forcedReaction={lastReaction === 'res_yes' ? 'res_yes' : 'task_done'}
          triggerKey={celebrationNonce}
          height={180}
          interactive={false}
          hideBubble
          fallback={<DoraBell size={58} delay={120} />}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 96,
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 300,
    borderRadius: 28,
    borderWidth: 2,
    paddingTop: 34,
    paddingHorizontal: 12,
    paddingBottom: 8,
    alignItems: 'center',
    elevation: 10,
  },
  stitch: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: 6,
    bottom: 6,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  title: {
    fontFamily: 'Fredoka_600SemiBold',
    fontSize: 18,
    marginBottom: 4,
  },
});
