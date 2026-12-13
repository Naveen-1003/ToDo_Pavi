import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '../store/useAppStore';
import { getTheme, PageKey } from '../theme/themes';
import { AmbientBackdrop } from './AmbientBackdrop';

interface ScreenShellProps {
  page: PageKey;
  children: ReactNode;
}

export function ScreenShell({ page, children }: ScreenShellProps) {
  const themeId = useAppStore((s) => s.settings.active_theme);
  const theme = getTheme(themeId);

  return (
    <View style={[styles.root, { backgroundColor: theme.pageBg[page] }]}>
      <AmbientBackdrop />
      <SafeAreaView style={styles.safe}>{children}</SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
});
