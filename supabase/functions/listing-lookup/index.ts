// 의뢰인이 붙여넣은 매물 링크를 서버에서 열어 주소·임대료·중개사무소·인스펙션 시간을 읽어 옵니다.
// 요청: { url }  응답: { info, fetched: true } 또는 { info, fetched: false, reason: 'blocked' | 'unsupported' | 'error' }
// - info에는 링크 주소만 보고 알 수 있는 정보(Suburb 등)가 항상 들어 있습니다.
// - realestate.com.au는 봇 차단이 강해서 서버에서 거의 항상 막힙니다(→ 앱이 '페이지 글 붙여넣기'를 안내).
// - 아무 사이트나 열어주는 통로가 되지 않도록, 로그인한 사용자만 + 아래 사이트만 허용합니다.
import { handler, HttpError, json, requireUser } from '../_shared/common.ts';
import { listingSource, mergeListing, parseListingHtml, parseListingUrl, upcoming } from '../_shared/listing.ts';

const ALLOWED = /(^|\.)(realestate\.com\.au|domain\.com\.au)$/i;
const MAX_BYTES = 4_000_000;

/** 브리즈번 오늘 날짜 YYYY-MM-DD */
const todayBrisbane = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Brisbane' }).format(new Date());

Deno.serve(handler(async req => {
  await requireUser(req);
  const { url } = await req.json().catch(() => ({}));
  if (typeof url !== 'string' || url.length > 500 || !listingSource(url)) throw new HttpError(400, 'A listing link (https://…) is required');

  const target = new URL(url.trim());
  const fromUrl = parseListingUrl(target.href);
  if (target.protocol !== 'https:' || !ALLOWED.test(target.hostname)) {
    return json({ info: fromUrl, fetched: false, reason: 'unsupported' });
  }

  try {
    const res = await fetch(target.href, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-AU,en;q=0.9',
      },
    });
    // 리다이렉트로 다른 사이트로 넘어가면 읽지 않습니다.
    if (!ALLOWED.test(new URL(res.url || target.href).hostname)) return json({ info: fromUrl, fetched: false, reason: 'unsupported' });
    if (!res.ok) {
      console.log('listing fetch blocked', target.hostname, res.status);
      return json({ info: fromUrl, fetched: false, reason: 'blocked', status: res.status });
    }
    const html = (await res.text()).slice(0, MAX_BYTES);
    const page = parseListingHtml(html, target.href);
    const info = mergeListing(page, fromUrl);
    if (info.inspections) info.inspections = upcoming(info.inspections, todayBrisbane()).slice(0, 6);
    // 페이지에서 아무것도 못 읽었으면(봇 확인 화면 등) 막힌 것으로 봅니다.
    const got = !!(page.address || page.rent || page.agency);
    return json({ info, fetched: got, reason: got ? undefined : 'blocked' });
  } catch (e) {
    console.error('listing fetch failed', target.hostname, e);
    return json({ info: fromUrl, fetched: false, reason: 'error' });
  }
}));
