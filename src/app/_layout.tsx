import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';

import { SignIn } from '@/components/sign-in';
import { C } from '@/constants/theme';
import { useNotificationTaps } from '@/lib/push';
import { StoreProvider, useStore } from '@/lib/store';

/** 실서비스 모드에서는 로그인해야 앱을 볼 수 있습니다. 데모 모드는 바로 통과. */
function AuthGate() {
  const { live, authReady, session } = useStore();
  if (live && !authReady) {
    return <View style={{ flex: 1, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#fff" /></View>;
  }
  if (live && !session) return <SignIn />;
  return <><Stack screenOptions={{ headerShown: false }} /><NotificationTaps /></>;
}

/** 푸시 알림을 누르면 해당 의뢰·일감·채팅 화면으로 이동 */
function NotificationTaps() {
  useNotificationTaps();
  return null;
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <StatusBar style="light" />
      <AuthGate />
    </StoreProvider>
  );
}
