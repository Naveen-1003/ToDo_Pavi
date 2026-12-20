import { Tabs } from 'expo-router';
import { CompanionArcTabBar } from '../../components/CompanionArcTabBar';
import { useAppStore } from '../../store/useAppStore';
import { getTheme } from '../../theme/themes';

export default function TabsLayout() {
  const themeId = useAppStore((s) => s.settings.active_theme);
  const reduceMotion = useAppStore((s) => s.settings.reduce_motion === '1');
  const theme = getTheme(themeId);

  return (
    <Tabs
      tabBar={(props) => <CompanionArcTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // Cross-fade between tabs; the scene colour avoids a white dip mid-fade.
        animation: reduceMotion ? 'none' : 'fade',
        sceneStyle: { backgroundColor: theme.pageBg.home },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
      <Tabs.Screen name="resolutions" options={{ title: 'Resolutions' }} />
      <Tabs.Screen name="notes" options={{ title: 'Notes' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
