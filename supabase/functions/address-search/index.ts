// 의뢰 주소 칸 자동완성 (2026-12-26 YC). Google Places API (New)를 서버에서만 불러요 (키는 앱에 안 보여요).
// 요청
//   { action: 'suggest', q, session }  → { items: [{ id, main, secondary }] }
//   { action: 'details', id, session } → { address, suburb, postcode, state, lat, lng }
// - 로그인한 사용자만. session = 앱이 주소 하나 고를 때마다 새로 만드는 무작위 글자(Google 세션 요금 묶음).
// - 하루 한도: 전체 ADDRESS_DAILY_MAX(기본 300), 한 사람 ADDRESS_USER_DAILY_MAX(기본 60) 번 검색.
//   넘거나 키·SQL이 없으면 { items: [], reason } 으로 답하고, 앱은 그냥 직접 쓰게 둬요.
// - 퀸즐랜드 안에서만 찾아요.
import { admin, handler, HttpError, json, requireUser } from '../_shared/common.ts';

const QLD = { low: { latitude: -29.2, longitude: 137.9 }, high: { latitude: -9.0, longitude: 153.7 } };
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

type Comp = { longText?: string; shortText?: string; types?: string[] };

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const body = await req.json().catch(() => ({})) as { action?: string; q?: string; id?: string; session?: string };
  const key = Deno.env.get('GOOGLE_MAPS_API_KEY')?.trim();
  if (!key) return json({ items: [], reason: 'no_key' });
  const session = typeof body.session === 'string' && /^[\w-]{8,64}$/.test(body.session) ? body.session : undefined;

  if (body.action === 'suggest') {
    const q = typeof body.q === 'string' ? body.q.trim() : '';
    if (q.length < 3 || q.length > 120) return json({ items: [] });
    if (!(await allowed(user.id))) return json({ items: [], reason: 'limit' });
    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      signal: AbortSignal.timeout(6000),
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat',
      },
      body: JSON.stringify({
        input: q,
        sessionToken: session,
        includedRegionCodes: ['au'],
        includedPrimaryTypes: ['street_address', 'subpremise', 'premise'],
        locationRestriction: { rectangle: QLD },
        languageCode: 'en-AU',
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.log('address-search: autocomplete failed', res.status, JSON.stringify(j).slice(0, 300));
      return json({ items: [], reason: 'error' });
    }
    type Pred = { placeId: string; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } };
    const items = ((j.suggestions ?? []) as { placePrediction?: Pred }[])
      .map(s => s.placePrediction).filter((p): p is Pred => !!p?.placeId)
      .map(p => ({ id: p.placeId, main: p.structuredFormat?.mainText?.text ?? '', secondary: p.structuredFormat?.secondaryText?.text ?? '' }))
      .filter(p => p.main).slice(0, 5);
    return json({ items });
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
