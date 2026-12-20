import { ReactNode, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from 'expo-router';
import { useAppStore } from '../store/useAppStore';
import { getTheme, PageKey } from '../theme/themes';
import { AmbientBackdrop } from './AmbientBackdrop';

interface ScreenShellProps {
  page: PageKey;
  children: ReactNode;
}

export function ScreenShell({ page, children }: ScreenShellProps) {
  const themeId = useAppStore((s) => s.settings.active_theme);
  const reduceMotion = useAppStore((s) => s.settings.reduce_motion === '1');
  const theme = getTheme(themeId);
  const focused = useIsFocused();

  // Crossfade the page colour when the mood theme changes instead of snapping.
  const bg = useSharedValue(theme.pageBg[page]);
  useEffect(() => {
    const next = theme.pageBg[page];
    bg.value = reduceMotion ? next : withTiming(next, { duration: 520, easing: Easing.inOut(Easing.cubic) });
  }, [theme, page, reduceMotion, bg]);
  const rootStyle = useAnimatedStyle(() => ({ backgroundColor: bg.value }));

  return (
    <Animated.View style={[styles.root, rootStyle]}>
      {/* Tabs stay mounted; only the visible one should animate particles. */}
      <AmbientBackdrop paused={!focused} />
      <SafeAreaView style={styles.safe}>{children}</SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
});
