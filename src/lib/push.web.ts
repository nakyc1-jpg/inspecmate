// 웹은 푸시 알림을 지원하지 않습니다 (앱 안에서는 실시간으로 갱신됩니다).
export const setOpenScreen = (_url: string | null) => {};
export const getPushToken = async (): Promise<string | null> => null;
export const useNotificationTaps = () => {};
