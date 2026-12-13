// 홈페이지에서 넘어온 의뢰 정보 (웹 전용)
// 예: https://app.inspectorentals.com.au/new?listing=<매물 링크>&tier=standard&lang=ko
// 로그인·가입(메일 인증 후 새 탭) 뒤에도 이어지도록 브라우저 localStorage에 하루 동안 보관합니다.
import { Platform } from 'react-native';

import type { TierId } from './domain';
import { isLang, langFromLocale, type Lang } from './i18n';

export type WebIntent = { listing?: string; tier?: TierId };

const KEY = 'inspecto.webIntent';
const DAY = 24 * 60 * 60 * 1000;
const TIER_IDS: TierId[] = ['basic', 'standard', 'premium'];
const web = Platform.OS === 'web' && typeof window !== 'undefined';

function params(): URLSearchParams | null {
  if (!web) return null;
  try { return new URLSearchParams(window.location.search); } catch { return null; }
}

/** 앱이 열릴 때 한 번: 주소에 listing/tier가 있으면 보관하고, 주소창에서는 지웁니다. */
function capture() {
  const p = params();
  if (!p) return;
  const listing = (p.get('listing') || '').trim();
  const tierRaw = (p.get('tier') || '').trim().toLowerCase() as TierId;
  const tier = TIER_IDS.includes(tierRaw) ? tierRaw : undefined;
  const okListing = /^https?:\/\/\S+\.\S+/i.test(listing) ? listing.slice(0, 1000) : undefined;
  if (!okListing && !tier) return;
  try { window.localStorage.setItem(KEY, JSON.stringify({ listing: okListing, tier, at: Date.now() })); } catch {}
  try {
    const u = new URL(window.location.href);
    u.searchParams.delete('listing'); u.searchParams.delete('tier');
    window.history.replaceState(window.history.state, '', u.pathname + (u.search || '') + u.hash);
  } catch {}
}
capture();

/** 보관된 의뢰 정보가 있는지 (꺼내지 않음) */
export function hasWebIntent(): boolean {
  if (!web) return false;
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    return !!v && Date.now() - (v.at || 0) < DAY;
  } catch { return false; }
}

/** 보관된 의뢰 정보를 꺼내고 지웁니다. 새 의뢰 화면에서 한 번만 사용. */
export function takeWebIntent(): WebIntent | null {
  if (!hasWebIntent()) return null;
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    window.localStorage.removeItem(KEY);
    return { listing: v.listing || undefined, tier: v.tier || undefined };
  } catch { return null; }
}

/** 웹에서 처음 보여줄 언어: 주소의 ?lang=ko (en/ko/ja/zh/es), 아니면 브라우저 언어 */
export function webStartLang(): Lang | null {
  if (!web) return null;
  const q = (params()?.get('lang') || '').toLowerCase();
  if (isLang(q)) return q;
  const nav = typeof navigator !== 'undefined' ? navigator.language || '' : '';
  const l = langFromLocale(nav);
  return l && l !== 'en' ? l : null;
}
