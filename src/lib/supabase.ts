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

/** 서버가 "로그인 안 됨"으로 거절했을 때 던지는 문구. 토스트에서 "다시 로그인해 주세요"로 바뀌어요. */
export const SESSION_EXPIRED = 'SESSION_EXPIRED';

/**
 * 서버 함수 호출. 실패하면 서버가 보낸 오류 문구로 예외를 던집니다.
 *
 * 로그인 토큰은 아직 유효해서 DB 읽기는 되는데, 로그인 기록(세션)이 서버에서 이미 끝난 경우가 있어요
 * (다른 기기에서 전체 로그아웃, 토큰 갱신 충돌 등). 그러면 서버 함수만 "Not signed in"으로 거절해요.
 * 그때는 토큰을 한 번 새로 받아 다시 시도하고, 그래도 안 되면 이 기기에서 로그아웃시켜
 * 로그인 화면이 바로 보이게 합니다.
 */
export async function callFunction<T>(name: string, body: Record<string, unknown>, retried = false): Promise<T> {
  if (!supabase) throw new Error('Supabase is not configured');
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) {
    let msg = error.message;
    let details: Record<string, unknown> = {};
    const res = (error as { context?: Response }).context;
    try {
      const j = res ? await res.json() : null;
      if (j?.error) { msg = j.error; details = j; }
    } catch {}
    if (res?.status === 401 || msg === 'Not signed in') {
      if (!retried) {
        const { data: r, error: re } = await supabase.auth.refreshSession();
        if (!re && r.session) return callFunction<T>(name, body, true);
      }
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      throw new Error(SESSION_EXPIRED);
    }
    // 서버가 보낸 code 등(예: { code: 'too_far', distance_m: 320 })을 붙여서 던집니다.
    throw Object.assign(new Error(msg), { details });
  }
  return data as T;
}
