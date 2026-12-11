// 가입 확인 메일의 링크를 누른 뒤 돌아올 앱 주소
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

export const CONFIRMED_PATH = '/auth/confirmed';

/**
 * 웹: 지금 열려 있는 주소 기준 (예: http://localhost:8081/auth/confirmed)
 * 휴대폰: 앱 주소 (예: inspecmate://auth/confirmed, Expo Go에서는 exp://.../--/auth/confirmed)
 * 이 주소는 Supabase → Authentication → URL Configuration → Redirect URLs 에 허용돼 있어야 해요.
 */
export function confirmRedirectUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin + CONFIRMED_PATH;
  return Linking.createURL(CONFIRMED_PATH);
}

export type ConfirmResult =
  | { ok: true }
  | { ok: false; code: string; message: string }
  /** 메일 템플릿이 ?token_hash=... 로 보낸 경우: 사용자가 버튼을 눌러야 인증 (메일 보안 검사기가 링크를 미리 열어도 안전) */
  | { ok: 'pending'; tokenHash: string; type: string };

/**
 * Supabase가 돌려보낸 주소를 읽습니다.
 * 인증 대기: ?token_hash=...&type=email (Supabase 메일 템플릿을 바꾼 경우, 권장)
 * 성공: #access_token=... 또는 ?code=... (이 시점에 이메일 확인은 이미 끝났어요)
 * 실패: #error=access_denied&error_code=otp_expired&error_description=... (쿼리로 올 수도 있음)
 */
export function readConfirmResult(url: string | null | undefined): ConfirmResult {
  const params = new Map<string, string>();
  if (url) {
    const hashAt = url.indexOf('#');
    const queryAt = url.indexOf('?');
    const parts: string[] = [];
    if (queryAt >= 0) parts.push(url.slice(queryAt + 1, hashAt > queryAt ? hashAt : undefined));
    if (hashAt >= 0) parts.push(url.slice(hashAt + 1));
    for (const p of parts) {
      for (const [k, v] of new URLSearchParams(p)) params.set(k, v);
    }
  }
  const error = params.get('error') || params.get('error_code');
  const tokenHash = params.get('token_hash');
  if (!error && tokenHash) return { ok: 'pending', tokenHash, type: params.get('type') || 'email' };
  if (!error) return { ok: true };
  return {
    ok: false,
    code: params.get('error_code') || error,
    message: (params.get('error_description') || '').replace(/\+/g, ' '),
  };
}
