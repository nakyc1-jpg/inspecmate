// 홈페이지에서 넘어온 의뢰 정보 (웹 전용)
// 예: https://app.inspectorentals.com.au/new?listing=<매물 링크>&tier=standard&lang=ko
// 로그인·가입(메일 인증 후 새 탭) 뒤에도 이어지도록 브라우저 localStorage에 하루 동안 보관합니다.
import { Platform } from 'react-native';

import type { TierId } from './domain';
import { isLang, langFromLocale, type Lang } from './i18n';

/** text·image: PC의 'Inspecto로 보내기' 북마크가 매물 페이지에서 보낸 페이지 글·대표 사진 */
export type WebIntent = { listing?: string; tier?: TierId; text?: string; image?: string };

/** 북마크가 보내는 글의 최대 길이 */
export const BOOKMARK_TEXT_MAX = 20000;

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
  if (!web) return;
  if (captureBookmark()) return;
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
/**
 * 'Inspecto로 보내기' 북마크: /new#inspecto={"u":링크,"t":페이지 글,"i":사진}
 * 주소의 # 뒤는 서버로 전송되지 않고 이 브라우저 안에서만 쓰입니다.
 */
function captureBookmark(): boolean {
  const h = window.location.hash || '';
  if (!h.startsWith('#inspecto=')) return false;
  try {
    const d = JSON.parse(decodeURIComponent(h.slice('#inspecto='.length))) as { u?: unknown; t?: unknown; i?: unknown };
    const listing = typeof d.u === 'string' && /^https?:\/\/\S+\.\S+/i.test(d.u) ? d.u.slice(0, 1000) : undefined;
    const text = typeof d.t === 'string' ? d.t.slice(0, BOOKMARK_TEXT_MAX) : undefined;
    const image = typeof d.i === 'string' && /^https:\/\/\S+$/i.test(d.i) ? d.i.slice(0, 1000) : undefined;
    if (listing || text) window.localStorage.setItem(KEY, JSON.stringify({ listing, text, image, at: Date.now() }));
  } catch {}
  try { window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search); } catch {}
  return true;
}
capture();

/**
 * PC 북마크바에 끌어다 놓는 'Inspecto로 보내기' 버튼의 코드.
 * 사용자가 매물 페이지를 보고 있을 때 누르면, 그 사람 브라우저에서 화면의 글을 모아 이 앱의 새 의뢰 화면을 엽니다.
 * (사용자가 직접 '전체 선택 → 복사 → 붙여넣기' 하는 것과 같은 일을 한 번에 해 줍니다.)
 */
export function bookmarkletCode(appOrigin: string): string {
  const js = `(function(){var m=document.querySelector('meta[property="og:image"]');`
    + `var d={u:location.href,t:(document.body.innerText||'').slice(0,${BOOKMARK_TEXT_MAX}),i:m?m.content:''};`
    + `window.open(${JSON.stringify(appOrigin + '/new#inspecto=')}+encodeURIComponent(JSON.stringify(d)),'_blank');})()`;
  return 'javascript:' + js;
}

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
    // 북마크로 열렸을 때 주소창의 #inspecto=… 도 지웁니다 (새로고침해도 다시 채우지 않도록)
    if (window.location.hash.startsWith('#inspecto=')) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    return { listing: v.listing || undefined, tier: v.tier || undefined, text: v.text || undefined, image: v.image || undefined };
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
