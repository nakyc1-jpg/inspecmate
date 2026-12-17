// 매물 링크 자동 채우기 (앱 쪽).
// 파싱 규칙은 서버 함수와 같은 파일(supabase/functions/_shared/listing.ts)을 씁니다.
import { Platform } from 'react-native';

import { iso } from './domain';
import { callFunction, LIVE } from './supabase';
import { mergeListing, parseListingHtml, parseListingText, parseListingUrl, upcoming, type ListingInfo } from '../../supabase/functions/_shared/listing';

export { agentLine, extractListingUrl, listingSource, mergeListing, parseListingText, parseListingUrl, type Inspection, type ListingInfo } from '../../supabase/functions/_shared/listing';

/** url: 짧은 공유 링크를 따라간 최종 주소 (알 때만) */
export type LookupResult = { info: ListingInfo; url?: string; fetched: boolean; reason?: 'blocked' | 'unsupported' | 'error' };

/**
 * 링크 → 정보. 링크 주소에서 바로 알 수 있는 것은 즉시, 나머지는 서버 함수로 페이지를 읽어서 채웁니다.
 * 데모 모드(서버 없음)나 서버 오류 때는 링크 주소에서 알 수 있는 것만 돌려줍니다.
 */
export async function lookupListing(url: string): Promise<LookupResult> {
  const fromUrl = parseListingUrl(url);
  // 휴대폰 앱에서는 기기에서 직접 페이지를 열어 봅니다. (서버는 사이트가 데이터센터 접속을 막아서 실패하는 경우가 많음)
  // 웹 브라우저에서는 다른 사이트를 직접 읽을 수 없어서(CORS) 건너뜁니다.
  if (Platform.OS !== 'web') {
    const onDevice = await readOnDevice(url);
    if (onDevice) return { info: mergeListing(onDevice.info, parseListingUrl(onDevice.url), fromUrl), url: onDevice.url, fetched: true };
  }
  if (!LIVE) return { info: fromUrl, fetched: false, reason: 'unsupported' };
  try {
    const r = await callFunction<LookupResult>('listing-lookup', { url });
    return { ...r, info: mergeListing(r.info, r.url ? parseListingUrl(r.url) : null, fromUrl) };
  } catch (e) {
    console.warn('listing-lookup failed', e);
    return { info: fromUrl, fetched: false, reason: 'error' };
  }
}

/** 붙여넣은 페이지 글 → 정보 (오늘 이후 인스펙션만) */
export function listingFromText(text: string, suburbHint?: string): ListingInfo {
  const today = iso(new Date());
  const info = parseListingText(text, today, suburbHint);
  if (info.inspections) info.inspections = upcoming(info.inspections, today);
  return info;
}

/** 기기에서 매물 페이지를 열어 읽기 (짧은 링크는 따라간 최종 주소로). 못 읽으면 null */
async function readOnDevice(url: string): Promise<{ info: ListingInfo; url: string } | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(url.trim(), { signal: ctrl.signal, headers: { Accept: 'text/html', 'Accept-Language': 'en-AU,en;q=0.9' } });
    clearTimeout(timer);
    if (!res.ok) return null;
    const finalUrl = res.url || url;
    const info = parseListingHtml(await res.text(), finalUrl);
    if (!(info.address || info.rent || info.agency)) return null;
    if (info.inspections) info.inspections = upcoming(info.inspections, iso(new Date())).slice(0, 6);
    return { info, url: finalUrl };
  } catch {
    return null;
  }
}
