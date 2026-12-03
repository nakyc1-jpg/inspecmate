import { Tabs } from 'expo-router/js-tabs';

import { ICONS, Icon } from '@/components/ui';
import { C } from '@/constants/theme';
import { useStore } from '@/lib/store';

export default function RequesterTabs() {
  const { t } = useStore();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.primary, tabBarInactiveTintColor: C.muted }}>
      <Tabs.Screen name="index" options={{ title: t('tab.home'), tabBarIcon: ({ color }) => <Icon name={ICONS.home} color={color} size={22} /> }} />
      <Tabs.Screen name="new" options={{ title: t('tab.new'), tabBarIcon: ({ color }) => <Icon name={ICONS.plus} color={color} size={22} /> }} />
      <Tabs.Screen name="trust" options={{ title: t('tab.trust'), tabBarIcon: ({ color }) => <Icon name={ICONS.shield} color={color} size={22} /> }} />
    </Tabs>
  );
}
