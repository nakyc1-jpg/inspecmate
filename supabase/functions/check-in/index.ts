// Mate가 현장에 도착해서 누르는 GPS 체크인.
// 앱이 보낸 기기 좌표와 매물 좌표 사이 거리를 서버에서 계산해서, 가까울 때만 체크인 처리합니다.
// 매물 좌표는 처음 체크인할 때 주소로 찾아서(지오코딩) jobs에 저장해 둡니다.
// 요청: { job_id, lat, lng, accuracy, mocked? }  응답: { distance_m, precision }
// 거절 시: { error, code: 'too_far' | 'weak_gps' | 'mock_location', distance_m?, limit_m? } (422)
import { admin, handler, HttpError, json, requireUser } from '../_shared/common.ts';

/** 정확한 번지가 찾아지면 100m, 거리(도로) 수준까지만 찾아지면 300m 안에서 체크인 허용 */
const RADIUS_EXACT_M = 100;
const RADIUS_APPROX_M = 300;
/** GPS 오차는 최대 50m까지만 봐줍니다. 오차가 150m보다 크면 다시 시도하게 합니다. */
const MAX_ACCURACY_BONUS_M = 50;
const MAX_ACCURACY_M = 150;

type Precision = 'exact' | 'approx' | 'none';

/** 두 좌표 사이 거리(m) */
function distanceM(lat1: number, lng1: number, lat2: number, lng2: number) {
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
async function geocode(address: string, suburb: string): Promise<{ lat: number; lng: number; precision: Precision } | null> {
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

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { job_id, lat, lng, accuracy, mocked } = await req.json();
  if (!job_id || !isNum(lat) || !isNum(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new HttpError(400, 'job_id, lat and lng are required');
  }
  const acc = isNum(accuracy) && accuracy >= 0 ? accuracy : MAX_ACCURACY_M;

  const { data: job } = await admin.from('jobs').select('*').eq('id', job_id).maybeSingle();
  if (!job || job.mate_id !== user.id) throw new HttpError(404, 'Job not found');
  if (job.status !== 'assigned' || !job.paid) throw new HttpError(409, 'cannot check in');

  // 안드로이드는 가짜 위치 앱을 쓰면 mocked=true가 옵니다.
  if (mocked === true) {
    return json({ error: 'Turn off mock/fake location apps and try again.', code: 'mock_location' }, 422);
  }
  if (acc > MAX_ACCURACY_M) {
    return json({ error: 'GPS signal is too weak. Move outside or near a window and try again.', code: 'weak_gps', accuracy_m: Math.round(acc) }, 422);
  }

  // 매물 좌표: 저장된 게 없으면 지금 찾아서 저장
  let precision = job.geo_precision as Precision | null;
  let plat = job.lat as number | null;
  let plng = job.lng as number | null;
  if (!precision) {
    const geo = await geocode(job.address, job.suburb);
    precision = geo?.precision ?? 'none';
    plat = geo?.lat ?? null;
    plng = geo?.lng ?? null;
    await admin.from('jobs').update({ lat: plat, lng: plng, geo_precision: precision }).eq('id', job_id);
  }

  let distance: number | null = null;
  if (precision !== 'none' && plat != null && plng != null) {
    distance = Math.round(distanceM(lat, lng, plat, plng));
    const limit = precision === 'exact' ? RADIUS_EXACT_M : RADIUS_APPROX_M;
    if (distance - Math.min(acc, MAX_ACCURACY_BONUS_M) > limit) {
      return json({ error: `You're ${distance} m from the property. Check in within ${limit} m.`, code: 'too_far', distance_m: distance, limit_m: limit }, 422);
    }
  }
  // 주소를 지도에서 못 찾은 경우(precision 'none')는 체크인은 허용하고, 기기 위치를 기록해 두어 나중에 확인할 수 있게 합니다.

  const note = distance != null
    ? `${distance} m from the property (GPS ±${Math.round(acc)} m)`
    : 'Location recorded (address not found on the map)';
  const { data: updated } = await admin.from('jobs')
    .update({
      status: 'checked_in',
      checkin_at: new Date().toISOString(),
      checkin_note: note,
      checkin_lat: lat,
      checkin_lng: lng,
      checkin_accuracy_m: Math.round(acc),
      checkin_distance_m: distance,
    })
    .eq('id', job_id).eq('mate_id', user.id).eq('status', 'assigned').eq('paid', true)
    .select('id');
  if (!updated?.length) throw new HttpError(409, 'cannot check in');

  return json({ distance_m: distance, precision });
}));
