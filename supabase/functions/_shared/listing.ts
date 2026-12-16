// 매물 링크/페이지에서 주소·임대료·중개사무소·인스펙션 시간을 뽑아내는 순수 함수 모음.
// 앱(src/lib/listing.ts)과 서버 함수(listing-lookup) 양쪽에서 같이 씁니다.
// 여기에는 import를 두지 마세요 (Deno와 앱 번들러 둘 다에서 그대로 읽혀야 합니다).

export type ListingSource = 'realestate' | 'domain' | 'other';

export interface Inspection {
  /** 매물 현지 날짜 YYYY-MM-DD */
  date: string;
  /** 시작 시간 HH:MM (24시간) */
  time: string;
  /** 끝 시간 HH:MM */
  end?: string;
}

export interface ListingInfo {
  source?: ListingSource;
  /** 거리 주소, 예: '504/8 Bank Street' */
  address?: string;
  suburb?: string;
  state?: string;
  postcode?: string;
  /** 주당 임대료 (A$) */
  rent?: number;
  agency?: string;
  agents?: string[];
  /** 공개 인스펙션 일정 (가까운 순) */
  inspections?: Inspection[];
  /** 대표 사진 주소 (페이지의 og:image, https만) */
  image?: string;
}

const STATES = ['qld', 'nsw', 'vic', 'sa', 'wa', 'tas', 'act', 'nt'];
const STATE_RE = STATES.join('|');
const STATE_TZ: Record<string, string> = {
  QLD: 'Australia/Brisbane', NSW: 'Australia/Sydney', VIC: 'Australia/Melbourne', ACT: 'Australia/Sydney',
  TAS: 'Australia/Hobart', SA: 'Australia/Adelaide', NT: 'Australia/Darwin', WA: 'Australia/Perth',
};

// 도메인 링크 주소에서 '거리 이름'이 끝나는 단어를 찾을 때 씁니다.
const STREET_TYPES = new Set([
  'street', 'st', 'road', 'rd', 'avenue', 'ave', 'av', 'drive', 'dr', 'court', 'ct', 'place', 'pl', 'lane', 'ln',
  'crescent', 'cres', 'cr', 'parade', 'pde', 'terrace', 'tce', 'way', 'close', 'cl', 'boulevard', 'boulevarde', 'bvd', 'blvd',
  'highway', 'hwy', 'circuit', 'cct', 'grove', 'gr', 'esplanade', 'esp', 'square', 'sq', 'walk', 'row', 'rise',
  'parkway', 'pkwy', 'promenade', 'prom', 'track', 'mews', 'loop', 'crest', 'glen', 'outlook', 'vista', 'link',
  'quay', 'retreat', 'chase', 'gardens', 'gdns', 'alley', 'arcade', 'circle', 'cir', 'heights', 'hts', 'junction',
]);

const pad = (n: number) => String(n).padStart(2, '0');

/** 'west+end' / 'west-end' → 'West End' */
function titleCase(s: string) {
  return s.replace(/[+_-]+/g, ' ').trim().toLowerCase()
    .replace(/(^|[\s'(])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase())
    .replace(/\bMc([a-z])/g, (_, c: string) => 'Mc' + c.toUpperCase());
}

const clean = (s: unknown) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '') || undefined;

/** 지원하는 매물 사이트인지 */
export function listingSource(url: string): ListingSource | null {
  let host: string;
  try { host = new URL(url.trim()).hostname.toLowerCase(); } catch { return null; }
  if (host === 'realestate.com.au' || host.endsWith('.realestate.com.au')) return 'realestate';
  if (host === 'domain.com.au' || host.endsWith('.domain.com.au')) return 'domain';
  return 'other';
}

/**
 * 붙여넣은 글에서 매물 링크만 꺼냅니다.
 * 휴대폰 '공유' 버튼으로 복사하면 'Check out this property on Domain: https://…' 처럼 글이 붙어 오는데,
 * 이 경우에도 링크만 골라냅니다. 'www.domain.com.au/…' 처럼 https:// 가 빠진 것도 받아요.
 * 링크가 여러 개면 매물 사이트 링크를 우선합니다. 못 찾으면 undefined.
 */
export function extractListingUrl(text: string): string | undefined {
  if (!text) return undefined;
  const found: string[] = [];
  for (const m of text.matchAll(/\b((?:https?:\/\/|www\.)[^\s<>"'`]+|(?:[a-z0-9-]+\.)*(?:realestate|domain)\.com\.au\/[^\s<>"'`]+)/gi)) {
    let u = m[1].replace(/[),.;:!?\]}>]+$/, '');
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { new URL(u); found.push(u); } catch { /* 링크 모양이 아님 */ }
  }
  return found.find(u => listingSource(u) !== 'other') ?? found[0];
}

/** Domain·REA 주소 슬러그 '504-8-bank-street-west-end' → 주소·Suburb (거리 종류 단어로 나눔) */
function addressFromSlug(slug: string): { address?: string; suburb?: string } {
  const words = slug.split('-').filter(Boolean);
  // 앞쪽 숫자 묶음: '504-8-…' → 504/8, '12-…' → 12 (앞에 unit/apartment/lot 이 붙기도 함)
  let i = 0;
  const prefix: string[] = [];
  if (['unit', 'apartment', 'apt', 'lot', 'villa', 'townhouse', 'shop', 'suite'].includes(words[0] ?? '')) { prefix.push(titleCase(words[0])); i = 1; }
  const nums: string[] = [];
  while (i < words.length && /^\d+[a-z]?$/.test(words[i]) && nums.length < 2) nums.push(words[i++].toUpperCase());
  const rest = words.slice(i);
  // 거리 종류 단어(street, road…) 다음부터가 Suburb. 'the-esplanade' 처럼 거리 종류가 맨 앞일 수도 있어요.
  const k = rest.findIndex((w, idx) => idx >= 1 && idx < rest.length - 1 && STREET_TYPES.has(w));
  if (!nums.length || k < 1) return {};
  const number = nums.length === 2 ? `${nums[0]}/${nums[1]}` : nums[0];
  return {
    address: [...prefix, number, titleCase(rest.slice(0, k + 1).join(' '))].join(' '),
    suburb: titleCase(rest.slice(k + 1).join(' ')),
  };
}

/**
 * 링크 주소만 보고 알 수 있는 정보 (인터넷 요청 없이 바로).
 * - realestate.com.au: /property-unit-qld-west+end-445407352 → Suburb, 주
 * - domain.com.au: /504-8-bank-street-west-end-qld-4101-18461442 → 주소, Suburb, 우편번호
 */
export function parseListingUrl(url: string): ListingInfo {
  const source = listingSource(url);
  if (!source) return {};
  let path = '';
  try { path = decodeURIComponent(new URL(url.trim()).pathname).replace(/\/+$/, '').toLowerCase(); } catch { return { source }; }
  const last = path.split('/').pop() ?? '';

  if (source === 'realestate') {
    // 매물 페이지: /property-unit-qld-west+end-445407352 (거리 주소는 링크에 없음)
    const m = last.match(new RegExp(`^property-[a-z+-]+?-(${STATE_RE})-([a-z0-9+' -]+?)-(\\d{5,})$`));
    if (m) return { source, state: m[1].toUpperCase(), suburb: titleCase(m[2]) };
    // 집 정보 페이지: /property/504-8-bank-st-west-end-qld-4101
    const p = path.match(new RegExp(`/property/([a-z0-9-]+)-(${STATE_RE})-(\\d{4})$`));
    if (p) return { source, state: p[2].toUpperCase(), postcode: p[3], ...addressFromSlug(p[1]) };
    return { source };
  }

  if (source === 'domain') {
    const m = last.match(new RegExp(`^([a-z0-9-]+)-(${STATE_RE})-(\\d{4})-(\\d{5,})$`));
    if (!m) return { source };
    return { source, state: m[2].toUpperCase(), postcode: m[3], ...addressFromSlug(m[1]) };
  }
  return { source };
}

/** '$650 per week', '$650pw', '$1,160 / week' → 650. 월세 표기만 있으면 undefined */
export function parseRent(text: unknown): number | undefined {
  if (typeof text === 'number') return text > 0 && text < 20000 ? Math.round(text) : undefined;
  if (typeof text !== 'string') return undefined;
  const t = text.replace(/\s+/g, ' ');
  const weekly = t.match(/\$\s?(\d{1,3}(?:,\d{3})+|\d{2,5})(?:\.\d+)?\s*(?:per\s*week|p\/?\s?w\b|pw\b|\/\s*w(?:ee)?k\b|\/\s*w\b|a\s*week|weekly|wk\b)/i);
  if (weekly) return Number(weekly[1].replace(/,/g, ''));
  if (/month|pcm|p\.?c\.?m|bond|deposit/i.test(t)) return undefined;
  const any = t.match(/^\s*\$\s?(\d{1,3}(?:,\d{3})+|\d{2,5})(?:\.\d+)?\s*$/);
  const n = any ? Number(any[1].replace(/,/g, '')) : NaN;
  return n >= 50 && n <= 20000 ? n : undefined;
}

/** ISO 날짜시간 → 매물 현지 날짜·시간. 시간대 표시가 없으면 이미 현지 시간으로 봅니다. */
function localParts(iso: string, state?: string): { date: string; time: string } | null {
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) return null;
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(iso)) return { date: m[1], time: `${m[2]}:${m[3]}` };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: STATE_TZ[state ?? 'QLD'] ?? 'Australia/Brisbane',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(d);
    const g = (t: string) => parts.find(p => p.type === t)?.value ?? '';
    return { date: `${g('year')}-${g('month')}-${g('day')}`, time: `${g('hour')}:${g('minute')}` };
  } catch {
    return { date: m[1], time: `${m[2]}:${m[3]}` };
  }
}

/** 오늘(또는 기준일) 이후 일정만, 가까운 순으로 */
export function upcoming(list: Inspection[], today: string): Inspection[] {
  const seen = new Set<string>();
  return list
    .filter(x => x.date >= today && !seen.has(x.date + x.time) && seen.add(x.date + x.time))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

/** JSON 안에서 {start…: ISO, end…: ISO} 모양의 인스펙션 일정을 찾습니다 (사이트 구조가 바뀌어도 잘 버티도록). */
function findInspections(root: unknown, state?: string): Inspection[] {
  const out: Inspection[] = [];
  const isoOf = (v: unknown): string | undefined => {
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return v;
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      for (const k of ['isoDate', 'iso8601Value', 'value', 'dateTime']) if (typeof o[k] === 'string') return isoOf(o[k]);
    }
    return undefined;
  };
  const walk = (v: unknown, depth: number, underInspection: boolean) => {
    if (depth > 12 || !v || typeof v !== 'object') return;
    if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1, underInspection); return; }
    const o = v as Record<string, unknown>;
    let start: string | undefined;
    let end: string | undefined;
    for (const [k, val] of Object.entries(o)) {
      if (!start && /^(start|open|opening)(Time|DateTime|Date|At)?$/i.test(k)) start = isoOf(val);
      if (!end && /^(end|close|closing)(Time|DateTime|Date|At)?$/i.test(k)) end = isoOf(val);
    }
    if (start && (end || underInspection)) {
      const s = localParts(start, state);
      const e = end ? localParts(end, state) : null;
      if (s) out.push({ ...s, end: e?.time });
    }
    for (const [k, val] of Object.entries(o)) walk(val, depth + 1, underInspection || /inspection|openHouse|openForInspection/i.test(k));
  };
  walk(root, 0, false);
  return out;
}

function jsonScripts(html: string, re: RegExp): unknown[] {
  const out: unknown[] = [];
  for (const m of html.matchAll(re)) {
    try { out.push(JSON.parse(m[1])); } catch { /* 깨진 JSON은 건너뜀 */ }
  }
  return out;
}

function metaContent(html: string, name: string): string | undefined {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  const c = tag?.match(/content=["']([^"']*)["']/i)?.[1];
  return c ? decodeEntities(c) : undefined;
}

function decodeEntities(s: string) {
  return s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

/** 'Ray White West End · Emma Lee' */
export function agentLine(info: ListingInfo): string | undefined {
  const names = (info.agents ?? []).filter(n => n && !/concierge|leasing|property management|team/i.test(n)).slice(0, 2);
  const parts = [info.agency, names.join(', ')].filter(Boolean);
  return parts.length ? parts.join(' · ') : undefined;
}

/** 매물 페이지 HTML → 정보. 서버 함수에서 씁니다. */
export function parseListingHtml(html: string, url = ''): ListingInfo {
  const info: ListingInfo = { source: listingSource(url) ?? undefined };
  const set = <K extends keyof ListingInfo>(k: K, v: ListingInfo[K] | undefined) => {
    if (v !== undefined && v !== '' && info[k] === undefined) info[k] = v;
  };
  let inspections: Inspection[] = [];

  // 1) Domain: <script id="__NEXT_DATA__"> … props.pageProps.componentProps
  for (const data of jsonScripts(html, /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const cp = (data as { props?: { pageProps?: { componentProps?: Record<string, unknown> } } })?.props?.pageProps?.componentProps;
    if (!cp) continue;
    const unit = clean(cp.unitNumber);
    const street = [clean(cp.streetNumber), clean(cp.street)].filter(Boolean).join(' ');
    if (street) set('address', unit ? `${unit}/${street}` : street);
    set('suburb', clean(cp.suburb));
    set('state', clean(cp.stateAbbreviation)?.toUpperCase());
    set('postcode', clean(cp.postcode));
    const summary = cp.listingSummary as { title?: string } | undefined;
    set('rent', parseRent(summary?.title) ?? parseRent((cp.priceGuide as { displayPrice?: string } | undefined)?.displayPrice));
    set('agency', clean(cp.agencyName));
    const agents = Array.isArray(cp.agents) ? (cp.agents as { name?: string }[]).map(a => clean(a?.name)).filter((x): x is string => !!x) : [];
    if (agents.length) set('agents', agents);
    inspections = inspections.concat(findInspections(cp.inspection ?? cp.inspectionDetails, info.state));
  }

  // 2) realestate.com.au: window.ArgonautExchange = {...}; (urqlClientCache 안에 JSON이 문자열로 여러 번 들어 있음)
  const argo = html.match(/window\.ArgonautExchange\s*=\s*(\{[\s\S]+?\});\s*(?:<\/script>|window\.)/);
  if (argo) {
    try {
      const outer = JSON.parse(argo[1]) as Record<string, { urqlClientCache?: string }>;
      for (const app of Object.values(outer)) {
        if (!app?.urqlClientCache) continue;
        const cache = JSON.parse(app.urqlClientCache) as Record<string, { data?: string }>;
        for (const entry of Object.values(cache)) {
          if (!entry?.data) continue;
          const d = JSON.parse(entry.data) as { details?: { listing?: Record<string, unknown> } };
          const l = d?.details?.listing;
          if (!l) continue;
          const addr = l.address as { display?: { shortAddress?: string }; suburb?: string; state?: string; postcode?: string } | undefined;
          set('address', clean(addr?.display?.shortAddress));
          set('suburb', clean(addr?.suburb));
          set('state', clean(addr?.state)?.toUpperCase());
          set('postcode', clean(addr?.postcode));
          set('rent', parseRent((l.price as { display?: string } | undefined)?.display));
          set('agency', clean((l.listingCompany as { name?: string } | undefined)?.name));
          const listers = Array.isArray(l.listers) ? (l.listers as { name?: string }[]).map(a => clean(a?.name)).filter((x): x is string => !!x) : [];
          if (listers.length) set('agents', listers);
          inspections = inspections.concat(findInspections(l, info.state));
        }
      }
    } catch { /* 구조가 바뀌면 아래 일반 방법으로 */ }
  }

  // 3) 일반: JSON-LD 주소
  for (const data of jsonScripts(html, /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const items = Array.isArray(data) ? data : [data];
    for (const it of items as Record<string, unknown>[]) {
      const a = it?.address as Record<string, string> | undefined;
      if (a && typeof a === 'object' && a.streetAddress) {
        set('address', clean(a.streetAddress));
        set('suburb', clean(a.addressLocality));
        set('state', clean(a.addressRegion)?.toUpperCase());
        set('postcode', clean(a.postalCode));
      }
      if (/Event/i.test(String(it?.['@type'] ?? '')) && typeof it.startDate === 'string') {
        const s = localParts(it.startDate, info.state);
        const e = typeof it.endDate === 'string' ? localParts(it.endDate, info.state) : null;
        if (s) inspections.push({ ...s, end: e?.time });
      }
    }
  }

  // 4) 일반: og:title / description 의 '$650 per week'
  set('rent', parseRent(metaContent(html, 'og:title')) ?? parseRent(metaContent(html, 'og:description')) ?? parseRent(metaContent(html, 'description')));

  // 5) 대표 사진: og:image / twitter:image (https 주소만)
  const img = [metaContent(html, 'og:image'), metaContent(html, 'og:image:secure_url'), metaContent(html, 'twitter:image')]
    .find(u => !!u && /^https:\/\/\S+$/i.test(u.trim()));
  set('image', img?.trim());

  if (inspections.length) info.inspections = inspections;
  return info;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function to24(h: string, m: string, ap?: string) {
  let hh = Number(h);
  const a = ap?.toLowerCase();
  if (a === 'pm' && hh < 12) hh += 12;
  if (a === 'am' && hh === 12) hh = 0;
  return `${pad(hh)}:${pad(Number(m))}`;
}

/**
 * 사용자가 매물 페이지에서 복사해 붙여넣은 글 → 정보.
 * 자동으로 못 읽는 사이트(예: realestate.com.au)를 위한 방법입니다.
 * today: 'YYYY-MM-DD' (연도 추정용)
 */
export function parseListingText(text: string, today: string, suburbHint?: string): ListingInfo {
  const info: ListingInfo = {};
  const t = text.replace(/\r/g, '').replace(/[ \t ]+/g, ' ');

  // 주소: '3/12 Some Street, West End, Qld 4101' 또는 '3/12 Some St West End QLD 4101'
  // 페이지에는 '비슷한 매물' 주소도 섞여 있으므로, 링크의 Suburb와 같은 것을 우선, 없으면 맨 처음 것.
  const addrs = [...t.matchAll(new RegExp(
    `((?:(?:unit|apartment|apt|lot)\\s*)?\\d+[A-Za-z]?\\s*(?:\\/\\s*\\d+[A-Za-z]?)?(?:-\\d+)?\\s+[A-Za-z][A-Za-z' .-]*?\\s(?:${[...STREET_TYPES].join('|')}))\\.?,?\\s+([A-Za-z][A-Za-z' -]+?),?\\s+(${STATE_RE})\\s+(\\d{4})\\b`, 'gi'))];
  const hint = suburbHint?.trim().toLowerCase();
  const addr = (hint && addrs.find(a => a[2].trim().toLowerCase() === hint)) || addrs[0];
  if (addr) {
    info.address = addr[1].replace(/\s*\/\s*/, '/').trim();
    info.suburb = titleCase(addr[2]);
    info.state = addr[3].toUpperCase();
    info.postcode = addr[4];
  }

  // 중개사무소: REA 페이지의 'These properties from 4101 Property are shown…' / 'More properties from …'
  const agency = t.match(/(?:these|more)\s+properties\s+from\s+([^\n.]{2,60}?)(?:\s+are\s+shown|\s*\n|$)/im);
  if (agency) info.agency = agency[1].trim();

  // 임대료: '$650 per week' 처럼 '주당'이 붙은 첫 금액
  const rentLine = t.match(/\$\s?[\d,]{2,7}(?:\.\d+)?\s*(?:per\s*week|p\/?\s?w\b|pw\b|\/\s*w(?:ee)?k\b|a\s*week|weekly)/i);
  if (rentLine) info.rent = parseRent(rentLine[0]);

  // 인스펙션: 'Saturday 13 Dec 10:00am - 10:15am', 'Sat, 13 December 2026 10:00 am'
  const re = new RegExp(
    `(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join('|')})[a-z]*,?(?:\\s+(\\d{4}))?[\\s,·|-]{0,20}?(?:at\\s+)?(\\d{1,2})[:.](\\d{2})\\s*(am|pm)?(?:\\s*(?:-|–|to)\\s*(\\d{1,2})[:.](\\d{2})\\s*(am|pm)?)?`, 'gi');
  const list: Inspection[] = [];
  const [ty, tm] = today.split('-').map(Number);
  for (const m of t.matchAll(re)) {
    const mon = MONTHS.indexOf(m[2].toLowerCase().slice(0, 3)) + 1;
    let year = m[3] ? Number(m[3]) : ty;
    if (!m[3] && mon < tm - 1) year += 1; // 12월에 보는 1월 일정
    const ap = m[6] ?? m[9];
    list.push({
      date: `${year}-${pad(mon)}-${pad(Number(m[1]))}`,
      time: to24(m[4], m[5], ap),
      end: m[7] ? to24(m[7], m[8], m[9] ?? ap) : undefined,
    });
  }
  const next = upcoming(list, today);
  if (next.length) info.inspections = next;
  return info;
}

/** 앞쪽 정보가 우선. 비어 있는 칸만 뒤쪽 정보로 채웁니다. */
export function mergeListing(...infos: (ListingInfo | null | undefined)[]): ListingInfo {
  const out: ListingInfo = {};
  for (const info of infos) {
    if (!info) continue;
    for (const [k, v] of Object.entries(info) as [keyof ListingInfo, ListingInfo[keyof ListingInfo]][]) {
      if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
      if (out[k] === undefined) (out as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}
