// 거리 계산과 주소 → 좌표(지오코딩). check-in, job-alerts에서 함께 씁니다.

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
 * 주소 → 좌표. OpenStreetMap(Nominatim) 무료 검색을 씁니다(키 필요 없음, 초당 1건 이하).
 * '9/120 Logan Rd'처럼 호실이 붙은 주소는 건물 번지(120 Logan Rd)로 찾습니다.
 */
export async function geocode(address: string, suburb: string): Promise<{ lat: number; lng: number; precision: Precision } | null> {
  const street = address.replace(/^\s*(unit|apt|apartment|u)?\s*[\w-]+\s*\/\s*/i, '').trim();
  const tries: Record<string, string>[] = [
    { street, city: suburb, state: 'Queensland', country: 'Australia' },
    { q: `${street}, ${suburb}, QLD, Australia` },
  ];
  for (const params of tries) {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    for (const [k, v] of Object.entries({ ...params, format: 'jsonv2', addressdetails: '1', limit: '1', countrycodes: 'au' })) {
      url.searchParams.set(k, v);
    }
    const res = await fetch(url, { headers: { 'User-Agent': 'Inspecmate/1.0 (rental inspection app)', 'Accept-Language': 'en' } });
    if (!res.ok) { console.error('geocode failed', res.status); continue; }
    const [hit] = await res.json() as { lat: string; lon: string; address?: { house_number?: string } }[];
    if (hit) return { lat: Number(hit.lat), lng: Number(hit.lon), precision: hit.address?.house_number ? 'exact' : 'approx' };
  }
  return null;
}

