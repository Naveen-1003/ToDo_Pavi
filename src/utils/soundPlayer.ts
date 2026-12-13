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

export function playThemeChime(theme: ThemeId): void {
  try {
    const player = createAudioPlayer(SOUND_ASSETS[theme] ?? SOUND_ASSETS.pink);
    player.play();
    setTimeout(() => {
      try {
        player.remove();
      } catch {
        // Ignore cleanup errors
      }
    }, 2000);
  } catch {
    // Ignore audio errors on headless/muted devices
  }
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
