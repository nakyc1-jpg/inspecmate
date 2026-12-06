// 푸시 알림 (iOS/Android). 웹은 push.web.ts (아무것도 안 함).
// * 실제 푸시는 개발 빌드/스토어 빌드에서만 됩니다. Expo Go(안드로이드)와 시뮬레이터는 토큰을 못 받으므로 조용히 건너뜁니다.
// * 토큰을 받으려면 EAS 프로젝트 id가 필요합니다 (`npx eas-cli@latest init` 하면 app.json에 생김).
// * 알림 발송은 서버(DB 트리거 → Expo 푸시 서버)가 합니다. 앱은 토큰 등록과 알림 눌렀을 때 화면 이동만 합니다.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/** 지금 열려 있는 채팅 화면 주소. 그 채팅의 새 메시지 알림은 배너를 띄우지 않습니다. */
let openUrl: string | null = null;
export const setOpenScreen = (url: string | null) => { openUrl = url; };

Notifications.setNotificationHandler({
  handleNotification: async n => {
    const here = n.request.content.data?.url === openUrl;
    return { shouldShowBanner: !here, shouldShowList: !here, shouldPlaySound: !here, shouldSetBadge: false };
  },
});

/** 알림 권한을 받고 Expo 푸시 토큰을 돌려줍니다. 받을 수 없는 환경이면 null */
export async function getPushToken(): Promise<string | null> {
  if (!Device.isDevice) return null;
  if (Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return null; // Expo Go
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Inspecmate',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#1F5EFF',
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (e) {
    console.warn('push token failed', e);
    return null;
  }
}

const go = (r: Notifications.NotificationResponse | null) => {
  const url = r?.notification.request.content.data?.url;
  if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
};

/** 알림을 누르면 해당 화면(의뢰, 일감, 채팅)으로 이동. 로그인된 화면 안에서 한 번만 사용 */
export function useNotificationTaps() {
  useEffect(() => {
    // 앱이 꺼져 있을 때 알림을 눌러 연 경우
    const first = Notifications.getLastNotificationResponse();
    if (first) { Notifications.clearLastNotificationResponse(); setTimeout(() => go(first), 0); }
    const sub = Notifications.addNotificationResponseReceivedListener(r => {
      go(r);
      Notifications.clearLastNotificationResponse();
    });
    return () => sub.remove();
  }, []);
}
