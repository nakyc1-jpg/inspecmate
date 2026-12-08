import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';

import { SignIn } from '@/components/sign-in';
import { C } from '@/constants/theme';
import { useNotificationTaps } from '@/lib/push';
import { StoreProvider, useStore } from '@/lib/store';

/** 실서비스 모드에서는 로그인해야 앱을 볼 수 있습니다. 데모 모드는 바로 통과. */
function AuthGate() {
  const { live, authReady, session } = useStore();
  const path = usePathname();
  // 약관 페이지는 로그인 없이도 볼 수 있어야 해요 (앱 스토어 심사용 공개 링크)
  if (path.startsWith('/legal/')) return <Stack screenOptions={{ headerShown: false }} />;
  if (live && !authReady) {
    return <View style={{ flex: 1, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#fff" /></View>;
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
  // 브랜드 글꼴: 제목 Poppins, 본문 Inter (이름은 constants/theme.ts의 F와 같아요)
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Poppins_500Medium, Poppins_700Bold });
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: C.primary }} />;
  return (
    <StoreProvider>
      <StatusBar style="light" />
      <AuthGate />
    </StoreProvider>
  );
}
