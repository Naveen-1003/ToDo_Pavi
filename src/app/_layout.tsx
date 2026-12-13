import { useEffect } from 'react';
import { AppState } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Fredoka_500Medium, Fredoka_600SemiBold } from '@expo-google-fonts/fredoka';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useAppStore } from '../store/useAppStore';
import { ensureNotificationChannels } from '../notifications/channels';
import { reconcileNotificationLedger } from '../notifications/notificationService';
import { checkForegroundBackupOverdue, registerWeeklyBackupTask } from '../services/backupService';
import { ResolutionCheckInModal } from '../components/ResolutionCheckInModal';
import { ConfettiPourOverlay } from '../components/ConfettiPourOverlay';
import { CelebrationCharacterOverlay } from '../components/CelebrationCharacterOverlay';
import { getTheme } from '../theme/themes';

export default function RootLayout() {
  const loadApp = useAppStore((s) => s.loadApp);
  const ready = useAppStore((s) => s.ready);
  const settings = useAppStore((s) => s.settings);
  const setBackupError = useAppStore((s) => s.setBackupError);
  const onboardingDone = settings.onboarding_done === '1';
  const router = useRouter();
  const segments = useSegments();

  const [fontsLoaded] = useFonts({
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    loadApp().catch(console.error);
    ensureNotificationChannels().catch(console.error);
    registerWeeklyBackupTask().catch(console.error);
  }, [loadApp]);

  useEffect(() => {
    if (!ready || !onboardingDone) return;
    const runMaintenance = async () => {
      await reconcileNotificationLedger(useAppStore.getState().settings);
      const b = await checkForegroundBackupOverdue();
      setBackupError(b.error ?? null);
      if (b.ran) await useAppStore.getState().loadApp();
    };
    runMaintenance().catch(console.error);

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        runMaintenance().catch(console.error);
      }
    });
    return () => sub.remove();
  }, [ready, onboardingDone, setBackupError]);

  useEffect(() => {
    if (!ready || !fontsLoaded) return;
    const inOnboarding = segments[0] === 'onboarding';
    if (!onboardingDone && !inOnboarding) {
      router.replace('/onboarding');
    } else if (onboardingDone && inOnboarding) {
      router.replace('/(tabs)');
    }
  }, [ready, fontsLoaded, onboardingDone, segments, router]);

  if (!fontsLoaded || !ready) {
    return null;
  }

  const theme = getTheme(settings.active_theme);

  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
      <ResolutionCheckInModal />
      <CelebrationCharacterOverlay />
      <ConfettiPourOverlay />
    </>
  );
}
