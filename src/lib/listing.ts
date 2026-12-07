// 매물 링크 자동 채우기 (앱 쪽).
// 파싱 규칙은 서버 함수와 같은 파일(supabase/functions/_shared/listing.ts)을 씁니다.
import { iso } from './domain';
import { callFunction, LIVE } from './supabase';
import { mergeListing, parseListingText, parseListingUrl, upcoming, type ListingInfo } from '../../supabase/functions/_shared/listing';

export { agentLine, listingSource, parseListingText, parseListingUrl, type Inspection, type ListingInfo } from '../../supabase/functions/_shared/listing';

export type LookupResult = { info: ListingInfo; fetched: boolean; reason?: 'blocked' | 'unsupported' | 'error' };

/**
 * 링크 → 정보. 링크 주소에서 바로 알 수 있는 것은 즉시, 나머지는 서버 함수로 페이지를 읽어서 채웁니다.
 * 데모 모드(서버 없음)나 서버 오류 때는 링크 주소에서 알 수 있는 것만 돌려줍니다.
 */
export async function lookupListing(url: string): Promise<LookupResult> {
  const fromUrl = parseListingUrl(url);
  if (!LIVE) return { info: fromUrl, fetched: false, reason: 'unsupported' };
  try {
    const r = await callFunction<LookupResult>('listing-lookup', { url });
    return { ...r, info: mergeListing(r.info, fromUrl) };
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
