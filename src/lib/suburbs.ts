// Suburb 찾기 (2026-12-25 YC): 글자로 아무렇게나 넣지 않고 목록에서 골라 우편번호까지 저장해요.
// 목록은 qld-suburbs.ts (QLD 배달 지역). 지금은 QLD만 서비스해요.
import { QLD_SUBURBS } from './qld-suburbs';

export interface Suburb { name: string; postcode: string }

let cache: (Suburb & { key: string })[] | null = null;
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function all() {
  if (!cache) {
    cache = QLD_SUBURBS.split('\n').map(line => {
      const [name, postcode] = line.split('|');
      return { name, postcode, key: norm(name) };
    });
  }
  return cache;
}

export const suburbLabel = (s: Suburb) => `${s.name} QLD ${s.postcode}`;

/** "toow", "4066", "mt grav", "Toowong 4066" → 맞는 Suburb 목록 (이름 앞부분이 맞는 것 먼저) */
export function searchSuburbs(q: string, limit = 8): Suburb[] {
  let text = norm(q).replace(/\bqld\b/g, '').trim();
  const pc = /\b(4\d{0,3})\b/.exec(text)?.[1];
  text = text.replace(/\b\d+\b/g, '').replace(/\bmt\b/g, 'mount').replace(/\bpt\b/g, 'point').replace(/\bnth\b/g, 'north').replace(/\bsth\b/g, 'south').trim();
  if (!text && !pc) return [];
  const hits: { s: Suburb; rank: number }[] = [];
  for (const s of all()) {
    if (pc && !s.postcode.startsWith(pc)) continue;
    let rank: number;
    if (!text) rank = 3;
    else if (s.key === text) rank = 0;
    else if (s.key.startsWith(text)) rank = 1;
    else if (s.key.includes(' ' + text)) rank = 2;
    else continue;
    hits.push({ s, rank });
  }
  // 같은 순위면 브리즈번 쪽(우편번호 4000~4299)을 먼저
  const near = (s: Suburb) => (Number(s.postcode) < 4300 ? 0 : 1);
  hits.sort((a, b) => a.rank - b.rank || near(a.s) - near(b.s) || a.s.name.length - b.s.name.length || a.s.name.localeCompare(b.s.name) || a.s.postcode.localeCompare(b.s.postcode));
  return hits.slice(0, limit).map(h => ({ name: h.s.name, postcode: h.s.postcode }));
}

/** 매물 링크·예전 의뢰의 Suburb 글자를 목록의 한 곳으로 맞추기. 하나로 정해지지 않으면 null */
export function matchSuburb(name?: string, postcode?: string): Suburb | null {
  const key = norm(name ?? '').replace(/\bqld\b/g, '').replace(/\b\d{4}\b/g, '').trim();
  if (!key) return null;
  const pc = postcode && /^\d{4}$/.test(postcode) ? postcode : /\b(4\d{3})\b/.exec(name ?? '')?.[1];
  const same = all().filter(s => s.key === key && (!pc || s.postcode === pc));
  return same.length === 1 ? { name: same[0].name, postcode: same[0].postcode } : null;
}
