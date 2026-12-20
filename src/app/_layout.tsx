import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { useFonts } from 'expo-font';
import { Stack, router, usePathname } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Platform, View } from 'react-native';

import { SignIn } from '@/components/sign-in';
import { CONFIRMED_PATH, RESET_PATH } from '@/lib/auth-redirect';
import { C } from '@/constants/theme';
import { useNotificationTaps } from '@/lib/push';
import { StoreProvider, useStore } from '@/lib/store';
import { hasWebIntent } from '@/lib/web-intent';

// 웹: 메일 링크가 Redirect URLs 허용 목록에 없어 홈(/)으로 돌아온 경우에도 인증·비밀번호 화면으로 보내요.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  const { pathname, search, hash } = window.location;
  const q = search + hash;
  if (!pathname.startsWith('/auth/') && /(token_hash=|access_token=|error_code=)/.test(q)) {
    window.location.replace((/type=recovery/.test(q) ? RESET_PATH : CONFIRMED_PATH) + search + hash);
  }
}

/** 실서비스 모드에서는 로그인해야 앱을 볼 수 있습니다. 데모 모드는 바로 통과. */
function AuthGate() {
  const { live, authReady, session } = useStore();
  const cameFromSignIn = useRef(false);
  const path = usePathname();
  const signedOut = live && authReady && !session;
  useEffect(() => { if (signedOut) cameFromSignIn.current = true; }, [signedOut]);
  // 약관 페이지는 로그인 없이도 볼 수 있어야 해요 (앱 스토어 심사용 공개 링크)
  // 가입 확인 메일 링크로 열리는 '인증 완료' 화면도 로그인 없이 보여요
  if (path.startsWith('/legal/') || path.startsWith('/auth/')) return <Stack screenOptions={{ headerShown: false }} />;
  if (live && !authReady) {
    return <View style={{ flex: 1, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#fff" /></View>;
  }
  if (live && !session) return <SignIn />;
  return <><Stack screenOptions={{ headerShown: false }} /><NotificationTaps /><ModeSync fromSignIn={cameFromSignIn} /></>;
}

// 아래쪽 탭 화면 주소 → 위쪽 Client/Mate 선택 칸
const MATE_TABS = ['/jobs', '/schedule', '/earnings'];
const CLIENT_TABS = ['/', '/new', '/trust'];

/**
 * 위쪽 Client/Mate 선택과 보이는 화면을 항상 맞춥니다.
 * - 방금 로그인했으면 의뢰인 홈(/)에서 시작 (로그아웃 전 Mate 화면 주소가 남아 있어도)
 * - 그 밖에는 주소를 따라감 (예: 정산 설정 후 /earnings로 돌아오면 Mate)
 */
function ModeSync({ fromSignIn }: { fromSignIn: { current: boolean } }) {
  const { setMode, roles } = useStore();
  const path = usePathname();
  const clientOk = roles.includes('client');
  const mateOk = roles.includes('mate');
  // 주소가 바뀔 때만 맞춥니다 (선택 칸을 누르면 화면 이동이 따라오므로 그 사이에는 건드리지 않음)
  useEffect(() => {
    if (fromSignIn.current) {
      fromSignIn.current = false;
      // Mate로만 가입했으면 일감 찾기, 아니면 의뢰인 홈에서 시작
      if (!clientOk) { setMode('mate'); if (path !== '/jobs') router.replace('/jobs'); return; }
      setMode('requester');
      // 홈페이지에서 매물 링크를 들고 왔으면 바로 새 의뢰 화면으로
      const to = hasWebIntent() ? '/new' : '/';
      if (path !== to) router.replace(to);
      return;
    }
    // 가입 때 고르지 않은 역할의 탭 화면이면 내 역할 첫 화면으로
    if (CLIENT_TABS.includes(path) && !clientOk) { setMode('mate'); router.replace('/jobs'); return; }
    if (MATE_TABS.includes(path) && !mateOk) { setMode('requester'); router.replace('/'); return; }
    if (path === '/' && hasWebIntent()) { setMode('requester'); router.replace('/new'); return; }
    if (MATE_TABS.includes(path)) setMode('mate');
    else if (CLIENT_TABS.includes(path)) setMode('requester');
  }, [path, setMode, fromSignIn, clientOk, mateOk]);
  return null;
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
      <WebFrame><AuthGate /></WebFrame>
    </StoreProvider>
  );
}

/** 웹(컴퓨터 화면)에서는 앱을 가운데 휴대폰 너비로 보여줍니다. 휴대폰 브라우저에서는 꽉 차게. */
function WebFrame({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: '#E6EEEC' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: C.bg, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}
