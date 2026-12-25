// 의뢰 주소 칸 자동완성 (2026-12-26 YC). Google Places API (New)를 서버에서만 불러요 (키는 앱에 안 보여요).
// 요청
//   { action: 'suggest', q, session, suburb? }  → { items: [{ id, main, secondary }] }
//     suburb: 이미 고른 Suburb. 첫 검색 결과에 그 동네가 없으면 동네 이름을 붙여 한 번 더 찾아 맨 위에 둬요.
//   { action: 'details', id, session } → { address, suburb, postcode, state, lat, lng }
// - 로그인한 사용자만. session = 앱이 주소 하나 고를 때마다 새로 만드는 무작위 글자(Google 세션 요금 묶음).
// - 하루 한도: 전체 ADDRESS_DAILY_MAX(기본 300), 한 사람 ADDRESS_USER_DAILY_MAX(기본 60) 번 검색.
//   넘거나 키·SQL이 없으면 { items: [], reason } 으로 답하고, 앱은 그냥 직접 쓰게 둬요.
// - 퀸즐랜드 안에서만 찾아요.
import { admin, handler, HttpError, json, requireUser } from '../_shared/common.ts';

// 브리즈번 시티 (2026-12-26 YC: 브리즈번에서 가까운 주소가 먼저 나오게). QLD 다른 곳도 계속 찾을 수 있어요.
const BRISBANE = { latitude: -27.4698, longitude: 153.0251 };
const num = (v: string | undefined, d: number) => (v && /^\d+$/.test(v) ? Number(v) : d);

async function allowed(userId: string): Promise<boolean> {
  const { data, error } = await admin.rpc('bump_address_lookup', {
    p_user: userId,
    p_user_max: num(Deno.env.get('ADDRESS_USER_DAILY_MAX'), 60),
    p_total_max: num(Deno.env.get('ADDRESS_DAILY_MAX'), 300),
  });
  if (error) { console.log('address-search: quota rpc failed', error.message); return false; }
  return data === true;
}

type Hit = { id: string; main: string; secondary: string };

/** Google 자동완성 한 번. 브리즈번 가까운 순, QLD만. 실패하면 null */
async function search(key: string, q: string, session?: string): Promise<Hit[] | null> {
  const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    signal: AbortSignal.timeout(6000),
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.distanceMeters',
    },
    body: JSON.stringify({
      input: q,
      sessionToken: session,
      includedRegionCodes: ['au'],
      includedPrimaryTypes: ['street_address', 'subpremise', 'premise'],
      // 브리즈번 50km 안을 먼저 (bias라서 밖의 주소도 나와요)
      locationBias: { circle: { center: BRISBANE, radius: 50000 } },
      origin: BRISBANE,
      languageCode: 'en-AU',
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.log('address-search: autocomplete failed', res.status, JSON.stringify(j).slice(0, 300));
    return null;
  }
  type Pred = { placeId: string; distanceMeters?: number; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } };
  return ((j.suggestions ?? []) as { placePrediction?: Pred }[])
    .map(s => s.placePrediction).filter((p): p is Pred => !!p?.placeId)
    .map(p => ({ id: p.placeId, main: p.structuredFormat?.mainText?.text ?? '', secondary: (p.structuredFormat?.secondaryText?.text ?? '').replace(/,\s*Australia$/i, ''), d: p.distanceMeters ?? 1e9 }))
    .filter(p => p.main && /\bQLD\b/.test(p.secondary))
    .sort((a, b) => a.d - b.d)
    .map(({ id, main, secondary }) => ({ id, main, secondary }));
}

type Comp = { longText?: string; shortText?: string; types?: string[] };

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const body = await req.json().catch(() => ({})) as { action?: string; q?: string; id?: string; session?: string; suburb?: string };
  const key = Deno.env.get('GOOGLE_MAPS_API_KEY')?.trim();
  if (!key) return json({ items: [], reason: 'no_key' });
  const session = typeof body.session === 'string' && /^[\w-]{8,64}$/.test(body.session) ? body.session : undefined;

  if (body.action === 'suggest') {
    const q = typeof body.q === 'string' ? body.q.trim() : '';
    if (q.length < 3 || q.length > 120) return json({ items: [] });
    if (!(await allowed(user.id))) return json({ items: [], reason: 'limit' });
    const first = await search(key, q, session);
    if (!first) return json({ items: [], reason: 'error' });
    let items = first;
    const suburb = typeof body.suburb === 'string' ? body.suburb.trim().slice(0, 60) : '';
    const has = (list: Hit[]) => list.some(h => h.secondary.toLowerCase().startsWith(suburb.toLowerCase()));
    if (suburb && !q.includes(',') && !q.toLowerCase().includes(suburb.toLowerCase()) && !has(first) && (await allowed(user.id))) {
      const more = await search(key, `${q}, ${suburb} QLD`, session);
      if (more) {
        const near = more.filter(h => h.secondary.toLowerCase().startsWith(suburb.toLowerCase()));
        items = [...near, ...first.filter(h => !near.some(n => n.id === h.id))];
      }
    }
    return json({ items: items.slice(0, 5) });
  }

  if (body.action === 'details') {
    const id = typeof body.id === 'string' && /^[\w-]{10,300}$/.test(body.id) ? body.id : '';
    if (!id) throw new HttpError(400, 'Place id is required');
    const url = new URL(`https://places.googleapis.com/v1/places/${id}`);
    if (session) url.searchParams.set('sessionToken', session);
    url.searchParams.set('languageCode', 'en-AU');
    const res = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'addressComponents,location' },
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.log('address-search: details failed', res.status, JSON.stringify(j).slice(0, 300));
      throw new HttpError(502, 'Could not load that address');
    }
    const comps = (j.addressComponents ?? []) as Comp[];
    const get = (t: string, short = false) => {
      const c = comps.find(c => c.types?.includes(t));
      return (short ? c?.shortText : c?.longText) ?? '';
    };
    const unit = get('subpremise');
    const street = [get('street_number'), get('route', true)].filter(Boolean).join(' ');
    const address = unit && street ? `${unit}/${street}` : street;
    return json({
      address,
      hasUnit: !!unit,
      suburb: get('locality') || get('sublocality'),
      postcode: get('postal_code'),
      state: get('administrative_area_level_1', true),
      lat: j.location?.latitude ?? null,
      lng: j.location?.longitude ?? null,
    });
  }

  throw new HttpError(400, 'Unknown action');
}));
