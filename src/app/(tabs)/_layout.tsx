import { Redirect, Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { tabBarMetrics } from '@/components/ui/navigation-layout';
import { palette, shadow, typography } from '@/constants/theme';
import { useApp } from '@/state/app-context';

const tabIcon = (name: AppIconName) =>
  function Icon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <AppIcon name={name} size={focused ? 25 : 23} color={color} />;
  };

export default function TabsLayout() {
  const { state } = useApp();
  const { bottom } = useSafeAreaInsets();
  if (!state.hydrated) return null;
  if (!state.session) return <Redirect href="/(auth)/welcome" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.primaryDark,
        tabBarInactiveTintColor: palette.inkMuted,
        tabBarLabelStyle: { ...typography.micro, fontSize: 10 },
        tabBarStyle: {
          ...tabBarMetrics(bottom),
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          ...shadow.floating,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Plans', tabBarButtonTestID: 'tab-plans', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen name="people" options={{ title: 'People', tabBarButtonTestID: 'tab-people', tabBarIcon: tabIcon('people') }} />
      <Tabs.Screen name="invitations" options={{ title: 'Invites', tabBarButtonTestID: 'tab-invites', tabBarIcon: tabIcon('mail') }} />
      <Tabs.Screen name="profile" options={{ title: 'You', tabBarButtonTestID: 'tab-profile', tabBarIcon: tabIcon('person') }} />
    </Tabs>
  );
}
