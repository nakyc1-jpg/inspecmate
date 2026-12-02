import { Tabs } from 'expo-router/js-tabs';

import { ICONS, Icon } from '@/components/ui';
import { C } from '@/constants/theme';

export default function MateTabs() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.primary, tabBarInactiveTintColor: C.muted }}>
      <Tabs.Screen name="jobs" options={{ title: '일감 찾기', tabBarIcon: ({ color }) => <Icon name={ICONS.search} color={color} size={22} /> }} />
      <Tabs.Screen name="schedule" options={{ title: '내 일정', tabBarIcon: ({ color }) => <Icon name={ICONS.cal} color={color} size={22} /> }} />
      <Tabs.Screen name="earnings" options={{ title: '수익', tabBarIcon: ({ color }) => <Icon name={ICONS.wallet} color={color} size={22} /> }} />
    </Tabs>
  );
}
