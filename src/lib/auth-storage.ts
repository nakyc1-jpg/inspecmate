// 로그인 세션 저장소 (iOS/Android): Supabase 공식 Expo 가이드대로 expo-sqlite 기반 localStorage 사용
import 'expo-sqlite/localStorage/install';

export const authStorage = globalThis.localStorage;
