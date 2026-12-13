import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { ThemeId } from '../db/schema';

export const THEME_CHANNELS: Record<
  ThemeId,
  { id: string; name: string; sound: string; lightColor: string }
> = {
  pink: {
    id: 'theme_pink_v1',
    name: 'PocketMood — Lovely Pink',
    sound: 'pink_chime.wav',
    lightColor: '#FF8FAB',
  },
  joy: {
    id: 'theme_joy_v1',
    name: 'PocketMood — Joy',
    sound: 'joy_chime.wav',
    lightColor: '#FFBE0B',
  },
  sad: {
    id: 'theme_sad_v1',
    name: 'PocketMood — Sad',
    sound: 'sad_chime.wav',
    lightColor: '#60A5FA',
  },
  angry: {
    id: 'theme_angry_v1',
    name: 'PocketMood — Angry',
    sound: 'angry_chime.wav',
    lightColor: '#EF4444',
  },
  fear: {
    id: 'theme_fear_v1',
    name: 'PocketMood — Fear',
    sound: 'fear_chime.wav',
    lightColor: '#2DD4BF',
  },
};

export async function ensureNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  for (const ch of Object.values(THEME_CHANNELS)) {
    await Notifications.setNotificationChannelAsync(ch.id, {
      name: ch.name,
      importance: Notifications.AndroidImportance.HIGH,
      sound: ch.sound,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: ch.lightColor,
    });
  }
}

export function getChannelIdForTheme(theme: ThemeId): string {
  return THEME_CHANNELS[theme]?.id ?? THEME_CHANNELS.pink.id;
}
