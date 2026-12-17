// 가입 확인 메일·비밀번호 재설정 메일의 링크를 누른 뒤 돌아올 주소
import { router } from 'expo-router';
import { Platform } from 'react-native';

export const CONFIRMED_PATH = '/auth/confirmed';
export const RESET_PATH = '/auth/reset';

/** 웹 앱 주소. .env 에 EXPO_PUBLIC_WEB_APP_URL 이 있으면 그걸, 없으면 실제 웹 앱 주소를 씁니다. */
export const WEB_APP_URL = (process.env.EXPO_PUBLIC_WEB_APP_URL || 'https://app.inspectorentals.com.au').replace(/\/+$/, '');

/**
 * 메일 링크가 열릴 기본 주소.
 * 웹: 지금 열려 있는 주소 (예: https://app.inspectorentals.com.au, 테스트 땐 http://localhost:8081)
 * 휴대폰 앱: 웹 앱 주소. 메일 앱은 exp://, inspecmate:// 같은 앱 주소 링크를 눌러도 안 열리는 경우가 많아서
 *   어느 기기·어느 메일 앱에서 눌러도 열리는 https 웹 주소를 씁니다. 인증이 끝나면 앱은 자동으로 로그인돼요.
 *   (메일에는 6자리 코드도 있어서, 앱에 코드를 넣어도 돼요.)
 * 이 주소들은 Supabase → Authentication → URL Configuration → Redirect URLs 에 허용돼 있어야 해요.
 */
function base(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return WEB_APP_URL;
}

/** 가입 확인 링크 */
export function confirmRedirectUrl(): string {
  return base() + CONFIRMED_PATH;
}

/** 비밀번호 재설정 링크 */
export function resetRedirectUrl(): string {
  return base() + RESET_PATH;
}

export type AuthLink = {
  /** 메일 템플릿이 ?token_hash=... 로 보낸 경우 (권장: 메일 보안 검사기가 링크를 미리 열어도 안전) */
  tokenHash?: string;
  type?: string;
  /** Supabase 기본 템플릿: 이미 인증된 뒤 #access_token=...&refresh_token=... 로 돌아옴 */
  accessToken?: string;
  refreshToken?: string;
  /** 실패: #error=access_denied&error_code=otp_expired&error_description=... */
  error?: { code: string; message: string };
};

/** 메일 링크로 열린 주소에서 값을 읽습니다 (? 뒤와 # 뒤 모두). */
export function readAuthLink(url: string | null | undefined): AuthLink {
  const params = new Map<string, string>();
  if (url) {
    const hashAt = url.indexOf('#');
    const queryAt = url.indexOf('?');
    const parts: string[] = [];
    if (queryAt >= 0 && (hashAt < 0 || queryAt < hashAt)) parts.push(url.slice(queryAt + 1, hashAt > queryAt ? hashAt : undefined).replace(/\?/g, '&'));
    if (hashAt >= 0) parts.push(url.slice(hashAt + 1));
    for (const p of parts) {
      for (const [k, v] of new URLSearchParams(p)) params.set(k, v);
    }
  }
  const err = params.get('error') || params.get('error_code');
  return {
    tokenHash: params.get('token_hash') || undefined,
    type: params.get('type') || undefined,
    accessToken: params.get('access_token') || undefined,
    refreshToken: params.get('refresh_token') || undefined,
    error: err ? { code: params.get('error_code') || err, message: (params.get('error_description') || '').replace(/\+/g, ' ') } : undefined,
  };
}

/** 링크가 만료됐거나 이미 사용된 경우 */
export const isExpiredError = (e?: { code: string; message: string }) => !!e && /expired|invalid|used/i.test(e.code + ' ' + e.message);

/** 이메일 주소 기본 모양 검사 */
export const looksLikeEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s.trim());

/** 웹 주소창에서 인증 코드를 지우고 앱 홈으로 */
export function goHome() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.history.replaceState(null, '', '/');
  router.replace('/');
}

/** 메일 속 인증 코드 (Supabase 설정에 따라 6~10자리 숫자) */
export const looksLikeCode = (s: string) => /^\d{6,10}$/.test(s.trim());
