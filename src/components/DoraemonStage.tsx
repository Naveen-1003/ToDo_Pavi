import { ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Fit,
  RiveView,
  useRiveFile,
  useRiveNumber,
  useViewModelInstance,
} from '@rive-app/react-native';
import { CompanionReactionType, useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';
import { triggerMoodHaptic } from '../utils/soundPlayer';

const DORAEMON_RIV = require('../../assets/rive/doraemon.riv');

const REACTION_CODE: Record<CompanionReactionType, number> = {
  idle: 0,
  task_done: 1,
  res_yes: 2,
  res_no: 3,
  gadget: 4,
};

const MOOD_CODE: Record<string, number> = {
  pink: 0,
  joy: 1,
  sad: 2,
  angry: 3,
  fear: 4,
};

const MOOD_CAPTION: Record<string, string> = {
  pink: 'Sweet day ahead! Tap me to say hi.',
  joy: 'Feeling unstoppable today!',
  sad: "Take it slow—I'm right here with you.",
  angry: 'Channel that fire into crossing tasks off!',
  fear: 'One tiny step at a time. You are safe.',
};

interface DoraemonStageProps {
  forcedReaction?: CompanionReactionType;
  triggerKey?: number;
  height?: number;
  interactive?: boolean;
  hideBubble?: boolean;
  pausedOverride?: boolean;
  /** Shown (centred) until the Rive file has loaded, then replaced by a fade-in. */
  fallback?: ReactNode;
}

export function DoraemonStage({
  forcedReaction,
  triggerKey = 0,
  height = 220,
  interactive = true,
  hideBubble = false,
  pausedOverride = false,
  fallback,
}: DoraemonStageProps) {
  const settings = useAppStore((s) => s.settings);
  const reactionNonce = useAppStore((s) => s.reactionNonce);
  const lastReaction = useAppStore((s) => s.lastReaction);
  const reduceMotion = settings.reduce_motion === '1';
  const theme = getTheme(settings.active_theme);

  const initialMood = MOOD_CODE[theme.id] ?? 0;
  const { riveFile } = useRiveFile(DORAEMON_RIV);
  const { instance } = useViewModelInstance(riveFile, {
    async: true,
    onInit: (vmi) => {
      vmi.numberProperty('mood')?.set(initialMood);
    },
  });
  const { setValue: setReaction } = useRiveNumber('reaction', instance);
  const { setValue: setMood } = useRiveNumber('mood', instance);

  // Keep latest setters in refs: @rive-app/react-native's useRiveProperty recreates
  // setValue whenever `value` changes, so putting it in effect deps causes an
  // infinite flicker loop.
  const setReactionRef = useRef(setReaction);
  setReactionRef.current = setReaction;
  const setMoodRef = useRef(setMood);
  setMoodRef.current = setMood;

  const [caption, setCaption] = useState<string | null>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const captionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const pressScale = useSharedValue(1);
  const bubblePop = useSharedValue(1);

  const stageAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const bubbleAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bubblePop.value }],
  }));

  const triggerCode = (code: number, msg?: string) => {
    if (!instance) return;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    if (captionTimer.current) clearTimeout(captionTimer.current);
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);

    // Reset for one frame so back-to-back one-shot reactions always re-fire
    setReactionRef.current(0);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      setReactionRef.current(code);
    });
    if (msg) {
      setCaption(msg);
      if (!reduceMotion) {
        bubblePop.value = withSequence(
          withTiming(0.92, { duration: 70 }),
          withSpring(1, theme.spring)
        );
      }
      captionTimer.current = setTimeout(() => {
        setCaption(null);
      }, 2400);
    }
    // Return smoothly to Idle right after the OneShot finishes (Gadget=1.2s, others=1.5s)
    const settleMs = code === 4 ? 1260 : 1560;
    resetTimer.current = setTimeout(() => {
      setReactionRef.current(0);
    }, settleMs);
  };

  useEffect(() => {
    if (!instance) return;
    setMoodRef.current(MOOD_CODE[theme.id] ?? 0);
  }, [instance, theme.id]);

  useEffect(() => {
    if (!instance || !forcedReaction || pausedOverride) return;
    triggerCode(REACTION_CODE[forcedReaction]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instance, forcedReaction, triggerKey, pausedOverride]);

  useEffect(() => {
    if (!instance || forcedReaction || reactionNonce === 0) return;
    triggerCode(REACTION_CODE[lastReaction]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instance, reactionNonce, lastReaction, forcedReaction]);

  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
      if (captionTimer.current) clearTimeout(captionTimer.current);
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePressIn = () => {
    if (!interactive || reduceMotion) return;
    pressScale.value = withSpring(0.94, { damping: 16, stiffness: 300 });
  };

  const handlePressOut = () => {
    if (!interactive || reduceMotion) return;
    pressScale.value = withSpring(1, theme.spring);
  };

  const handleTap = () => {
    if (!interactive) return;
    triggerMoodHaptic(theme.id);
    if (!reduceMotion) {
      pressScale.value = withSequence(
        withTiming(0.95, { duration: 60 }),
        withSpring(1, theme.spring)
      );
    }
    const pool: { code: number; msg: string }[] = [
      { code: 1, msg: 'Thumbs up! You got this!' },
      { code: 2, msg: 'Yay! Keep going!' },
      { code: 4, msg: 'Checking my 4D pocket for you!' },
    ];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    triggerCode(pick.code, pick.msg);
  };

  return (
    <Pressable
      accessibilityRole={interactive ? 'button' : 'image'}
      accessibilityLabel="Doraemon companion"
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handleTap}
      disabled={!interactive}
      style={styles.wrap}
    >
      {!hideBubble && (
        <Animated.View style={[styles.bubble, bubbleAnimStyle, { backgroundColor: theme.chipBg }]}>
          <Text style={[styles.bubbleText, { color: theme.text }]}>
            {caption ?? MOOD_CAPTION[theme.id] ?? MOOD_CAPTION.pink}
          </Text>
        </Animated.View>
      )}

      <Animated.View style={[styles.stage, stageAnimStyle, { height }]}>
        {riveFile && instance ? (
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(260)}
            style={styles.rive}
          >
            <RiveView
              file={riveFile}
              artboardName="Doraemon"
              stateMachineName="State Machine 1"
              dataBind={instance}
              fit={Fit.Contain}
              autoPlay
              paused={reduceMotion || pausedOverride}
              style={styles.rive}
            />
          </Animated.View>
        ) : fallback ? (
          <View style={styles.fallback}>{fallback}</View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center', gap: 8 },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    maxWidth: '92%',
  },
  bubbleText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    textAlign: 'center',
  },
  stage: {
    width: '100%',
  },
  rive: {
    flex: 1,
  },
  fallback: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
