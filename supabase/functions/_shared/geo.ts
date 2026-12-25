// 거리 계산과 주소 → 좌표(지오코딩). check-in, job-alerts에서 함께 씁니다.
// Google 키(Supabase 비밀값 GOOGLE_MAPS_API_KEY)가 있으면 Google, 없거나 실패하면 OpenStreetMap.

export type Precision = 'exact' | 'approx' | 'none';

/** 두 좌표 사이 거리(m) */
export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * 주소 → 좌표.
 * - Supabase 비밀값 GOOGLE_MAPS_API_KEY가 있으면 Google Geocoding을 씁니다.
 *   '20105/1 Ferry Road'처럼 호실이 붙은 주소는 그대로 한 번, 못 찾으면 건물 번지('1 Ferry Road')로 한 번 더 찾습니다.
 * - 키가 없거나 Google이 실패하면 예전처럼 OpenStreetMap(Nominatim, 무료, 키 없음)으로 찾습니다.
 * precision: exact = 번지까지 찾음, approx = 도로·건물 수준. 동네·우편번호 수준만 찾으면 null(못 찾음 취급).
 * 어느 쪽으로 찾았는지 / 왜 못 찾았는지 Supabase Edge Functions 로그에 'geocode ...' 줄로 남깁니다.
 */
/** postcode: 의뢰에서 목록으로 고른 Suburb의 우편번호 (있으면 같은 이름의 다른 동네와 헷갈리지 않아요) */
export async function geocode(address: string, suburb: string, postcode?: string | null): Promise<{ lat: number; lng: number; precision: Precision } | null> {
  const key = Deno.env.get('GOOGLE_MAPS_API_KEY')?.trim();
  if (key) {
    const building = stripUnit(address);
    for (const addr of building && building !== address.trim() ? [address.trim(), building] : [address.trim()]) {
      try {
        const hit = await geocodeGoogle(addr, suburb, key, postcode);
        if (hit) {
          console.log('geocode google ok', JSON.stringify({ addr, suburb, precision: hit.precision }));
          return hit;
        }
      } catch (e) {
        console.error('geocode google error, falling back to OpenStreetMap:', e instanceof Error ? e.message : e);
        break; // 키·결제·한도 문제는 다시 해도 같음
      }
    }
  } else {
    console.log('geocode: GOOGLE_MAPS_API_KEY not set, using OpenStreetMap');
  }
  const osm = await geocodeNominatim(address, suburb, postcode);
  console.log('geocode osm', JSON.stringify({ address, suburb, found: osm?.precision ?? null }));
  return osm;
}

/** '20105/1 Ferry Road', 'Unit 3/19 Smith St', 'U3 / 19 Smith St' → '1 Ferry Road', '19 Smith St' */
function stripUnit(address: string) {
  return address.replace(/^\s*(unit|apt|apartment|u)?\s*[\w-]+\s*\/\s*/i, '').trim();
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

interface GoogleResult {
  geometry: { location: { lat: number; lng: number }; location_type: string };
  types: string[];
  partial_match?: boolean;
  address_components: { long_name: string; short_name: string; types: string[] }[];
}

/** 집 위치로 쓰기엔 너무 넓은 결과 종류 */
const AREA_TYPES = ['locality', 'sublocality', 'postal_code', 'neighborhood', 'colloquial_area', 'political',
  'administrative_area_level_1', 'administrative_area_level_2', 'country'];

async function geocodeGoogle(address: string, suburb: string, key: string, postcode?: string | null): Promise<{ lat: number; lng: number; precision: Precision } | null> {
  const pc = postcode && /^\d{4}$/.test(postcode) ? postcode : '';
  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('address', `${address}, ${suburb} QLD${pc ? ' ' + pc : ''}, Australia`);
  url.searchParams.set('components', pc ? `country:AU|postal_code:${pc}` : 'country:AU');
  url.searchParams.set('region', 'au');
  url.searchParams.set('language', 'en');
  url.searchParams.set('key', key);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`google http ${res.status}`);
  const body = await res.json() as { status: string; error_message?: string; results: GoogleResult[] };
  if (body.status === 'ZERO_RESULTS') {
    console.log('geocode google: no results', JSON.stringify({ address, suburb }));
    return null;
  }
  // REQUEST_DENIED(키 제한·결제 문제), OVER_QUERY_LIMIT(한도 초과) 등은 OpenStreetMap으로 넘깁니다.
  if (body.status !== 'OK') throw new Error(`google ${body.status}: ${body.error_message ?? ''}`);
  const r = body.results[0];
  if (!r) return null;

  const lt = r.geometry.location_type;
  const locality = r.address_components.find(c => c.types.includes('locality'))?.long_name;
  const info = { address, suburb, types: r.types, location_type: lt, partial: !!r.partial_match, locality };

  // 의뢰에 적힌 동네와 다른 동네를 '비슷하게' 찾은 결과는 믿지 않습니다.
  if (r.partial_match && locality && suburb && norm(locality) !== norm(suburb)) {
    console.log('geocode google: other suburb, ignored', JSON.stringify(info));
    return null;
  }
  // 동네·우편번호 수준만 찾은 경우
  if (r.types.every(t => AREA_TYPES.includes(t))) {
    console.log('geocode google: area only, ignored', JSON.stringify(info));
    return null;
  }

  const { lat, lng } = r.geometry.location;
  const exact = lt === 'ROOFTOP' || lt === 'RANGE_INTERPOLATED';
  return { lat, lng, precision: exact && !r.types.includes('route') ? 'exact' : 'approx' };
}

/**
 * OpenStreetMap(Nominatim) 무료 검색을 씁니다(키 필요 없음, 초당 1건 이하).
 * '9/120 Logan Rd'처럼 호실이 붙은 주소는 건물 번지(120 Logan Rd)로 찾습니다.
 */
async function geocodeNominatim(address: string, suburb: string, postcode?: string | null): Promise<{ lat: number; lng: number; precision: Precision } | null> {
  const street = stripUnit(address);
  const pc = postcode && /^\d{4}$/.test(postcode) ? postcode : '';
  const tries: Record<string, string>[] = [
    { street, city: suburb, state: 'Queensland', country: 'Australia', ...(pc ? { postalcode: pc } : {}) },
    { q: `${street}, ${suburb}, QLD${pc ? ' ' + pc : ''}, Australia` },
  ];
  for (const params of tries) {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    for (const [k, v] of Object.entries({ ...params, format: 'jsonv2', addressdetails: '1', limit: '1', countrycodes: 'au' })) {
      url.searchParams.set(k, v);
    }
    const res = await fetch(url, { headers: { 'User-Agent': 'Inspecmate/1.0 (rental inspection app)', 'Accept-Language': 'en' } });
    if (!res.ok) { console.error('geocode osm http', res.status); continue; }
    const [hit] = await res.json() as { lat: string; lon: string; address?: { house_number?: string } }[];
    if (hit) return { lat: Number(hit.lat), lng: Number(hit.lon), precision: hit.address?.house_number ? 'exact' : 'approx' };
  }
  return null;
}

