import { Tabs } from 'expo-router/js-tabs';

import { ICONS, Icon } from '@/components/ui';
import { C } from '@/constants/theme';
import { useStore } from '@/lib/store';

export default function MateTabs() {
  const { t, jobs, meId, hasUnread } = useStore();
  const unread = jobs.filter(j => j.mateId === meId && hasUnread(j)).length;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.primary, tabBarInactiveTintColor: C.muted }}>
      <Tabs.Screen name="jobs" options={{ title: t('tab.jobs'), tabBarIcon: ({ color }) => <Icon name={ICONS.search} color={color} size={22} /> }} />
      <Tabs.Screen name="schedule" options={{ title: t('tab.schedule'), tabBarBadge: unread || undefined, tabBarIcon: ({ color }) => <Icon name={ICONS.cal} color={color} size={22} /> }} />
      <Tabs.Screen name="earnings" options={{ title: t('tab.earnings'), tabBarIcon: ({ color }) => <Icon name={ICONS.wallet} color={color} size={22} /> }} />
    </Tabs>
  );
}
