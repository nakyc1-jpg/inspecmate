// 의뢰인이 붙여넣은 매물 링크를 서버에서 열어 주소·임대료·중개사무소·인스펙션 시간을 읽어 옵니다.
// 요청: { url }  응답: { info, url, fetched: true } 또는 { info, fetched: false, reason: 'blocked' | 'unsupported' | 'error' }
// - info에는 링크 주소만 보고 알 수 있는 정보(Suburb 등)가 항상 들어 있습니다.
// - realestate.com.au는 봇 차단이 강해서 서버에서 거의 항상 막힙니다(→ 앱이 '페이지 글 붙여넣기'를 안내).
// - 아무 사이트나 열어주는 통로가 되지 않도록, 로그인한 사용자만 + 아래 사이트만 읽습니다.
// - 짧은 공유 링크(예: 앱의 '공유' 버튼이 만든 링크)는 '어디로 넘어가는지'만 따라가 보고(본문은 읽지 않음),
//   최종 주소가 아래 사이트일 때만 읽습니다. 응답의 url 에 최종 주소를 돌려줘요.
import { handler, HttpError, json, requireUser } from '../_shared/common.ts';
import { listingSource, mergeListing, parseListingHtml, parseListingUrl, upcoming } from '../_shared/listing.ts';

// 매물 페이지를 읽는 사이트. REA·Domain 말고는 링크 미리보기 수준(og 태그·JSON-LD 주소)만 씁니다.
const ALLOWED = /(^|\.)(realestate\.com\.au|domain\.com\.au|allhomes\.com\.au|homely\.com\.au|realestateview\.com\.au|rent\.com\.au|view\.com\.au)$/i;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

/** 사설망·IP 주소로는 요청하지 않습니다. */
function publicHost(host: string) {
  return /\.[a-z]{2,}$/i.test(host) && !/^(localhost|.*\.local|.*\.internal)$/i.test(host) && !/^[\d.]+$/.test(host) && !host.includes(':');
}

/** 짧은 링크 → 최종 주소. 본문은 읽지 않고 Location 헤더만 따라갑니다 (최대 5번). */
async function resolveShortLink(start: URL): Promise<URL> {
  let cur = start;
  for (let i = 0; i < 5; i++) {
    if (ALLOWED.test(cur.hostname)) return cur;
    if (cur.protocol !== 'https:' || !publicHost(cur.hostname)) return cur;
    const res = await fetch(cur.href, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(5000), headers: { 'User-Agent': UA } });
    await res.body?.cancel();
    const loc = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !loc) return cur;
    cur = new URL(loc, cur);
  }
  return cur;
}
const MAX_BYTES = 4_000_000;

/** 브리즈번 오늘 날짜 YYYY-MM-DD */
const todayBrisbane = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Brisbane' }).format(new Date());

Deno.serve(handler(async req => {
  await requireUser(req);
  const { url } = await req.json().catch(() => ({}));
  if (typeof url !== 'string' || url.length > 500 || !listingSource(url)) throw new HttpError(400, 'A listing link (https://…) is required');

  let target = new URL(url.trim());
  if (!ALLOWED.test(target.hostname)) {
    try { target = await resolveShortLink(target); } catch (e) { console.log('short link resolve failed', target.hostname, e instanceof Error ? e.message : e); }
  }
  const fromUrl = parseListingUrl(target.href);
  if (target.protocol !== 'https:' || !ALLOWED.test(target.hostname)) {
    console.log('listing unsupported site', target.hostname);
    return json({ info: fromUrl, url: target.href, fetched: false, reason: 'unsupported' });
  }

  try {
    const res = await fetch(target.href, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-AU,en;q=0.9',
      },
    });
    // 리다이렉트로 다른 사이트로 넘어가면 읽지 않습니다.
    if (!ALLOWED.test(new URL(res.url || target.href).hostname)) return json({ info: fromUrl, url: target.href, fetched: false, reason: 'unsupported' });
    if (!res.ok) {
      console.log('listing fetch blocked', target.hostname, res.status);
      return json({ info: fromUrl, fetched: false, url: target.href, reason: 'blocked', status: res.status });
    }
    const html = (await res.text()).slice(0, MAX_BYTES);
    const page = parseListingHtml(html, target.href);
    const info = mergeListing(page, fromUrl);
    if (info.inspections) info.inspections = upcoming(info.inspections, todayBrisbane()).slice(0, 6);
    // 페이지에서 아무것도 못 읽었으면(봇 확인 화면 등) 막힌 것으로 봅니다.
    const got = !!(page.address || page.rent || page.agency);
    return json({ info, url: target.href, fetched: got, reason: got ? undefined : 'blocked' });
  } catch (e) {
    console.error('listing fetch failed', target.hostname, e);
    return json({ info: fromUrl, url: target.href, fetched: false, reason: 'error' });
  }
}));
