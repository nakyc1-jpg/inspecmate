// 주소 자동완성 (앱 쪽). 실제 검색은 서버 함수 address-search가 Google로 해요 (키는 서버에만).
// 서버가 없거나(데모), 키·한도가 없으면 목록이 안 뜨고 그냥 직접 쓰면 돼요.
import { callFunction, LIVE } from './supabase';

export type AddressHit = { id: string; main: string; secondary: string };
export type AddressPick = { address: string; hasUnit: boolean; suburb: string; postcode: string; state: string; lat: number | null; lng: number | null };

/** 주소 하나 고를 때마다 새로 만드는 세션 글자 (Google이 한 묶음으로 요금을 매겨요) */
export const newSession = () => Array.from({ length: 24 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');

// 데모 모드에서 보여 줄 예시 주소
const DEMO: (AddressHit & { pick: AddressPick })[] = [
  ['21A Phillips St', 'Spring Hill QLD 4000', 'Spring Hill', '4000'],
  ['21 Phillips St', 'Spring Hill QLD 4000', 'Spring Hill', '4000'],
  ['120 Logan Rd', 'Woolloongabba QLD 4102', 'Woolloongabba', '4102'],
  ['45 Sylvan Rd', 'Toowong QLD 4066', 'Toowong', '4066'],
].map(([main, secondary, suburb, postcode], i) => ({
  id: 'demo' + i, main, secondary,
  pick: { address: main, hasUnit: false, suburb, postcode, state: 'QLD', lat: null, lng: null },
}));
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** suburb: 이미 고른 Suburb가 있으면 그 동네 주소를 먼저 보여 줘요 */
export async function suggestAddress(q: string, session: string, suburb?: string): Promise<AddressHit[]> {
  if (q.trim().length < 3) return [];
  if (!LIVE) {
    const k = squash(q.replace(/^\s*\w+\s*\/\s*/, ''));
    return DEMO.filter(d => squash(d.main + d.secondary).includes(k)).map(({ id, main, secondary }) => ({ id, main, secondary }));
  }
  try {
    const r = await callFunction<{ items: AddressHit[] }>('address-search', { action: 'suggest', q, session, suburb: suburb || undefined });
    return r.items ?? [];
  } catch (e) {
    console.warn('address-search failed', e);
    return [];
  }
}

export async function addressDetails(id: string, session: string): Promise<AddressPick | null> {
  if (!LIVE) return DEMO.find(d => d.id === id)?.pick ?? null;
  try {
    return await callFunction<AddressPick>('address-search', { action: 'details', id, session });
  } catch (e) {
    console.warn('address-search details failed', e);
    return null;
  }
}

/** '9/120 Logan Rd'처럼 친 호실 번호가 Google 결과에 없으면 앞에 붙여 줘요 */
export function keepUnit(typed: string, pick: AddressPick): string {
  const m = typed.match(/^\s*([0-9]+[a-z]?)\s*\/\s*\S/i);
  return m && !pick.hasUnit && pick.address ? `${m[1].toUpperCase()}/${pick.address}` : pick.address;
}

/** 아파트·유닛·스튜디오인데 주소에 호수가 없어 보이면 true (안내만 하고 신청은 막지 않아요) */
export function missingUnit(address: string, propertyType?: string): boolean {
  if (!address.trim() || !['apartment', 'unit', 'studio'].includes(propertyType ?? '')) return false;
  const a = address.trim();
  return !(/^[a-z]?\d+[a-z]?\s*\//i.test(a) || /^(unit|apt|apartment|u|flat|suite|shop)\s*\.?\s*\d/i.test(a));
}
