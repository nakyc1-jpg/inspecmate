import { Tabs } from 'expo-router/js-tabs';

import { ICONS, Icon } from '@/components/ui';
import { C } from '@/constants/theme';

export default function RequesterTabs() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.primary, tabBarInactiveTintColor: C.muted }}>
      <Tabs.Screen name="index" options={{ title: '내 의뢰', tabBarIcon: ({ color }) => <Icon name={ICONS.home} color={color} size={22} /> }} />
      <Tabs.Screen name="new" options={{ title: '의뢰하기', tabBarIcon: ({ color }) => <Icon name={ICONS.plus} color={color} size={22} /> }} />
      <Tabs.Screen name="trust" options={{ title: '안심 보장', tabBarIcon: ({ color }) => <Icon name={ICONS.shield} color={color} size={22} /> }} />
    </Tabs>
  );
}
