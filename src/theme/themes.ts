import { ThemeId } from '../db/schema';

export type PageKey = 'home' | 'tasks' | 'resolutions' | 'notes' | 'settings';

export interface ThemeTokens {
  id: ThemeId;
  label: string;
  isDark: boolean;
  pageBg: Record<PageKey, string>;
  surface: string;
  dialogBg: string;
  surfaceBorder: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  accent: string;
  danger: string;
  success: string;
  chipBg: string;
  spring: { damping: number; stiffness: number };
  particleMode: 'treats' | 'joy' | 'rain' | 'embers' | 'fireflies';
  confettiColors: string[];
}

export const THEMES: Record<ThemeId, ThemeTokens> = {
  pink: {
    id: 'pink',
    label: 'Lovely Pink',
    isDark: false,
    pageBg: {
      home: '#FFE4EC',
      tasks: '#FFD6E4',
      resolutions: '#FFC4D6',
      notes: '#FFF0F5',
      settings: '#F9CADC',
    },
    surface: 'rgba(255, 255, 255, 0.88)',
    dialogBg: '#FFF8FA',
    surfaceBorder: 'rgba(142, 18, 59, 0.16)',
    text: '#4A081E',
    textMuted: '#7A203E',
    primary: '#8E123B',
    primaryText: '#FFFFFF',
    accent: '#FF4D8D',
    danger: '#B91C1C',
    success: '#047857',
    chipBg: 'rgba(255, 255, 255, 0.72)',
    spring: { damping: 12, stiffness: 160 },
    particleMode: 'treats',
    confettiColors: ['#FF4D8D', '#FF8FAB', '#FBCFE8', '#FDE047', '#A5F3FC'],
  },
  joy: {
    id: 'joy',
    label: 'Joy',
    isDark: false,
    pageBg: {
      home: '#FFF9DB',
      tasks: '#FFF5C4',
      resolutions: '#FFFBEB',
      notes: '#FEF3C7',
      settings: '#FFEDD5',
    },
    surface: 'rgba(255, 255, 255, 0.92)',
    dialogBg: '#FFFDF4',
    surfaceBorder: 'rgba(154, 52, 18, 0.16)',
    text: '#3A2618',
    textMuted: '#7C4A21',
    primary: '#9A3412',
    primaryText: '#FFFFFF',
    accent: '#F59E0B',
    danger: '#B91C1C',
    success: '#047857',
    chipBg: 'rgba(255, 255, 255, 0.78)',
    spring: { damping: 10, stiffness: 185 },
    particleMode: 'joy',
    confettiColors: ['#FFBE0B', '#FB5607', '#06D6A0', '#3A86FF', '#FF006E'],
  },
  sad: {
    id: 'sad',
    label: 'Sad',
    isDark: true,
    pageBg: {
      home: '#0F172A',
      tasks: '#111A2E',
      resolutions: '#0D1526',
      notes: '#131D33',
      settings: '#0E1729',
    },
    surface: 'rgba(30, 41, 59, 0.90)',
    dialogBg: '#1E293B',
    surfaceBorder: 'rgba(148, 163, 184, 0.22)',
    text: '#F1F5F9',
    textMuted: '#CBD5E1',
    primary: '#60A5FA',
    primaryText: '#0F172A',
    accent: '#FBBF24',
    danger: '#F87171',
    success: '#34D399',
    chipBg: 'rgba(51, 65, 85, 0.85)',
    spring: { damping: 24, stiffness: 85 },
    particleMode: 'rain',
    confettiColors: ['#93C5FD', '#FBBF24', '#BAE6FD', '#E2E8F0'],
  },
  angry: {
    id: 'angry',
    label: 'Angry',
    isDark: true,
    pageBg: {
      home: '#160A0D',
      tasks: '#1B0C10',
      resolutions: '#14080B',
      notes: '#1E0E12',
      settings: '#170A0D',
    },
    surface: 'rgba(43, 16, 22, 0.92)',
    dialogBg: '#2B1016',
    surfaceBorder: 'rgba(248, 113, 113, 0.24)',
    text: '#FEE2E2',
    textMuted: '#FCA5A5',
    primary: '#EF4444',
    primaryText: '#FFFFFF',
    accent: '#F97316',
    danger: '#FCA5A5',
    success: '#34D399',
    chipBg: 'rgba(69, 10, 10, 0.85)',
    spring: { damping: 16, stiffness: 250 },
    particleMode: 'embers',
    confettiColors: ['#F97316', '#EF4444', '#FACC15', '#FEE2E2'],
  },
  fear: {
    id: 'fear',
    label: 'Fear',
    isDark: true,
    pageBg: {
      home: '#0B0F1A',
      tasks: '#0D1220',
      resolutions: '#0A0D18',
      notes: '#101526',
      settings: '#0C101D',
    },
    surface: 'rgba(27, 22, 44, 0.90)',
    dialogBg: '#1B162C',
    surfaceBorder: 'rgba(94, 234, 212, 0.22)',
    text: '#E2E8F0',
    textMuted: '#CBD5E1',
    primary: '#2DD4BF',
    primaryText: '#0B0F1A',
    accent: '#A78BFA',
    danger: '#F87171',
    success: '#34D399',
    chipBg: 'rgba(49, 46, 129, 0.45)',
    spring: { damping: 20, stiffness: 110 },
    particleMode: 'fireflies',
    confettiColors: ['#5EEAD4', '#A78BFA', '#99F6E4', '#E2E8F0'],
  },
};

export function getTheme(id: string | undefined): ThemeTokens {
  if (id && id in THEMES) return THEMES[id as ThemeId];
  return THEMES.pink;
}
