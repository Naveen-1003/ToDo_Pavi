import { Tabs } from 'expo-router';
import { CompanionArcTabBar } from '../../components/CompanionArcTabBar';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <CompanionArcTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
      <Tabs.Screen name="resolutions" options={{ title: 'Resolutions' }} />
      <Tabs.Screen name="notes" options={{ title: 'Notes' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
