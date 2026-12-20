import { createAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { ThemeId } from '../db/schema';

const SOUND_ASSETS: Record<ThemeId, number> = {
  pink: require('../../assets/sounds/pink_chime.wav'),
  joy: require('../../assets/sounds/joy_chime.wav'),
  sad: require('../../assets/sounds/sad_chime.wav'),
  angry: require('../../assets/sounds/angry_chime.wav'),
  fear: require('../../assets/sounds/fear_chime.wav'),
};

const CONGRATS_ASSET: number = require('../../assets/sounds/congrats.wav');

function playOnce(source: number, releaseAfterMs: number): void {
  try {
    const player = createAudioPlayer(source);
    player.play();
    setTimeout(() => {
      try {
        player.remove();
      } catch {
        // Ignore cleanup errors
      }
    }, releaseAfterMs);
  } catch {
    // Ignore audio errors on headless/muted devices
  }
}

export function playThemeChime(theme: ThemeId): void {
  playOnce(SOUND_ASSETS[theme] ?? SOUND_ASSETS.pink, 4500);
}

export function playCongratsSound(): void {
  playOnce(CONGRATS_ASSET, 4500);
}

export function triggerMoodHaptic(theme: ThemeId): void {
  const style =
    theme === 'angry'
      ? Haptics.ImpactFeedbackStyle.Heavy
      : theme === 'sad' || theme === 'fear'
        ? Haptics.ImpactFeedbackStyle.Light
        : Haptics.ImpactFeedbackStyle.Medium;
  Haptics.impactAsync(style).catch(() => {});
}
