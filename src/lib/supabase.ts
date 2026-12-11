// Supabase 클라이언트. .env에 키가 없으면 null이고, 앱은 지금처럼 데모 모드로 동작합니다.
import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { authStorage } from './auth-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** Supabase 프로젝트 주소 (영상 업로드처럼 직접 호출할 때 사용) */
export const SUPABASE_URL = url.replace(/\/+$/, '');
export const SUPABASE_KEY = key;

/** 실서비스 모드 여부: Supabase 주소와 키가 모두 있으면 true */
export const LIVE = !!(url && key);

export const supabase: SupabaseClient | null = LIVE
  ? createClient(url, key, {
      auth: { storage: authStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    })
  : null;

// 앱이 화면에 있을 때만 로그인 토큰 자동 갱신 (Supabase 권장)
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', state => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** 서버 함수 호출. 실패하면 서버가 보낸 오류 문구로 예외를 던집니다. */
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Supabase is not configured');
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) {
    let msg = error.message;
    let details: Record<string, unknown> = {};
    try {
      const res = (error as { context?: Response }).context;
      const j = res ? await res.json() : null;
      if (j?.error) { msg = j.error; details = j; }
    } catch {}
    // 서버가 보낸 code 등(예: { code: 'too_far', distance_m: 320 })을 붙여서 던집니다.
    throw Object.assign(new Error(msg), { details });
  }
  return data as T;
}
