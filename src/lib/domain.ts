// 도메인 모델과 예시 데이터. 화면 문구는 i18n.ts에 있습니다.
// 가격, 수수료 20%, 출시 도시(Brisbane), 대상(우선 임대만)은 2026-12-03 확정된 값입니다.

export type TierId = 'basic' | 'standard' | 'premium';
export type Status = 'open' | 'assigned' | 'checked_in' | 'reported' | 'completed' | 'disputed' | 'cancelled';
export type Tone = 'amber' | 'blue' | 'green' | 'grey' | 'red';
export type BadgeId = 'id' | 'police' | 'abn';
export type CheckId = (typeof CHECK_ITEMS)[number];

export interface Tier { id: TierId; price: number; popular?: boolean }
export interface Mate { id: string; name: string; rating: number; done: number; langs: string; badges: BadgeId[]; color: string; bio: { en: string; ko: string } }
export interface Photo { uri?: string; label: string }
export interface Report {
  scores: Record<string, number>;
  notes: Record<string, string>;
  photos: Photo[];
  summary: string;
  appLink: string;
  submittedAt: string;
}
export interface Job {
  id: string;
  mine?: boolean; // 데모: 현재 사용자가 의뢰인인 의뢰
  requester: string;
  address: string;
  suburb: string;
  rent: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  agent: string;
  tier: TierId;
  notes: string;
  url?: string;
  status: Status;
  /** Mate 기준 거리 (데모 값. 실서비스는 위치 기능 추가 전까지 없음) */
  km?: number;
  applicants: string[];
  mateId?: string;
  /** 의뢰인이 Mate를 선택하면서 결제했는지. 결제 금액은 리포트 확인 전까지 보관(에스크로). */
  paid?: boolean;
  checkIn?: { time: string; note: string };
  report?: Report;
  review?: { stars: number; text: string };
}

// 확정값: 가격(AUD, GST 포함), 플랫폼 수수료, 출시 도시
export const TIERS: Tier[] = [
  { id: 'basic', price: 49 },
  { id: 'standard', price: 69, popular: true },
  { id: 'premium', price: 89 },
];
export const FEE = 0.2;
export const LAUNCH_CITY = 'Brisbane';

export const tierOf = (id: TierId) => TIERS.find(t => t.id === id)!;
export const payout = (job: Job) => +(tierOf(job.tier).price * (1 - FEE)).toFixed(2);

export const CHECK_ITEMS = ['exterior', 'kitchen', 'bath', 'mould', 'light', 'noise', 'parking', 'area'] as const;

export const MATES: Record<string, Mate> = {
  m1: { id: 'm1', name: 'Jiwoo Park', rating: 4.9, done: 42, langs: 'Korean · English', badges: ['id', 'police', 'abn'], color: '#1F5EFF',
    bio: { en: 'Lived in South Brisbane for 3 years. Always films water pressure, mould and noise.', ko: 'South Brisbane 거주 3년차. 수압, 곰팡이, 소음은 꼭 영상으로 남겨요.' } },
  m2: { id: 'm2', name: 'Daniel Nguyen', rating: 4.8, done: 31, langs: 'English · Vietnamese', badges: ['id', 'abn'], color: '#127F4D',
    bio: { en: 'Two years of real estate photography. Available weekends and evenings.', ko: '부동산 사진 촬영 경력 2년. 주말·저녁 가능.' } },
  m3: { id: 'm3', name: 'Sophie Lee', rating: 4.7, done: 12, langs: 'Korean · English', badges: ['id'], color: '#9A6300',
    bio: { en: 'UQ postgrad. Quick to book around Toowong and St Lucia.', ko: 'UQ 대학원생. Toowong, St Lucia 주변 빠른 배정 가능.' } },
};
export const ME_MATE = 'm1'; // 데모: Mate 모드의 현재 사용자

export const STATUS: Record<Status, { tone: Tone; step: number }> = {
  open: { tone: 'amber', step: 1 },
  assigned: { tone: 'blue', step: 2 },
  checked_in: { tone: 'blue', step: 3 },
  reported: { tone: 'green', step: 4 },
  completed: { tone: 'grey', step: 5 },
  disputed: { tone: 'red', step: 4 },
  cancelled: { tone: 'grey', step: 0 },
};
export const STEP_COUNT = 5;
export const ACTIVE_MATE_STATUSES: Status[] = ['assigned', 'checked_in', 'reported', 'disputed'];

/* 날짜 유틸 */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
export const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const money = (n: number) => `A$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/* 예시 데이터 (영어 사용자 대상 서비스라 예시도 영어) */
export function seedJobs(): Job[] {
  const photos = (labels: string[]): Photo[] => labels.map(label => ({ label }));
  return [
    { id: 'j1', mine: true, requester: 'Me', address: '12/48 Grey St', suburb: 'South Brisbane', rent: 720, date: addDays(-1), time: '11:15', agent: 'Ray White South Brisbane · Emma', tier: 'standard', notes: 'Please check the washing machine connection and which way the balcony faces.', status: 'reported', km: 1.2, applicants: ['m2', 'm3'], mateId: 'm2', paid: true,
      checkIn: { time: '11:09', note: 'within 30 m of the property' },
      report: {
        scores: { exterior: 4, kitchen: 5, bath: 4, mould: 3, light: 5, noise: 3, parking: 4, area: 5 },
        notes: {
          bath: 'Good water pressure. Exhaust fan is a little noisy.',
          mould: 'One small mark in the bathroom ceiling corner (photo 6). Agent says it will be treated before move-in.',
          noise: 'Easy to talk with the Grey St windows closed. Buses are audible with them open.',
          light: 'Living room faces north. Bright without lights at 1 pm.',
          parking: 'One basement car space plus a storage cage.',
        },
        photos: photos(['Living', 'Kitchen', 'Bedroom 1', 'Bedroom 2', 'Bathroom', 'Bath ceiling', 'Balcony', 'Laundry', 'Car park']),
        summary: 'Well kept overall. Worth confirming the bathroom ceiling mark is fixed before move-in. I got the application link from Emma and attached it below.',
        appLink: 'apply.example.com/12-48-grey-st',
        submittedAt: '11:52',
      } },
    { id: 'j2', mine: true, requester: 'Me', address: '5 Sylvan Rd', suburb: 'Toowong', rent: 560, date: addDays(2), time: '16:30', agent: 'Place Toowong · Marcus', tier: 'basic', notes: 'How far is the nearest bus stop to UQ?', status: 'open', km: 2.4, applicants: ['m3', 'm2'] },
    { id: 'j3', mine: true, requester: 'Me', address: '3/17 Merthyr Rd', suburb: 'New Farm', rent: 650, date: addDays(-9), time: '10:00', agent: 'McGrath New Farm · Lily', tier: 'basic', notes: '', status: 'completed', km: 3.1, applicants: ['m1'], mateId: 'm1', paid: true,
      checkIn: { time: '09:55', note: 'within 20 m of the property' },
      report: { scores: { exterior: 4, kitchen: 3, bath: 4, mould: 5, light: 4, noise: 4, parking: 2, area: 5 }, notes: { parking: 'No off-street parking, street parking only.' }, photos: photos(['Living', 'Kitchen', 'Bathroom']), summary: 'Quiet street. Parking is the biggest downside.', appLink: 'apply.example.com/3-17-merthyr', submittedAt: '10:31' },
      review: { stars: 5, text: 'The video was so thorough it felt like I was there.' } },
    { id: 'j4', requester: 'Hannah · moving from Seoul', address: '807/31 Musk Ave', suburb: 'Kelvin Grove', rent: 610, date: addDays(1), time: '10:00', agent: 'LJ Hooker Kelvin Grove', tier: 'premium', notes: "I'd like to join on a live video call.", status: 'open', km: 2.1, applicants: [] },
    { id: 'j5', requester: 'Lucas · Sydney', address: '22 Ross St', suburb: 'Paddington', rent: 780, date: addDays(3), time: '12:45', agent: 'Belle Property Paddington', tier: 'standard', notes: 'How steep is the hill, and how many steps to the door?', status: 'open', km: 3.4, applicants: ['m2'] },
    { id: 'j6', requester: 'Mei · Melbourne', address: '14 Park Rd', suburb: 'Milton', rent: 540, date: addDays(2), time: '09:30', agent: 'Ray White Milton', tier: 'basic', notes: '', status: 'open', km: 1.6, applicants: [] },
    { id: 'j7', requester: 'Sora · Gold Coast', address: '6/90 Vulture St', suburb: 'West End', rent: 590, date: addDays(0), time: '15:00', agent: 'Urban Property West End · Josh', tier: 'standard', notes: "I'm getting a dog, so please check the yard fence.", status: 'assigned', km: 0.8, applicants: ['m1'], mateId: 'm1', paid: true },
    { id: 'j8', requester: 'Ken · Perth', address: '41 Dornoch Tce', suburb: 'Highgate Hill', rent: 690, date: addDays(-4), time: '13:00', agent: 'Ray White West End', tier: 'basic', notes: '', status: 'completed', km: 1.9, applicants: ['m1'], mateId: 'm1', paid: true, review: { stars: 5, text: 'Great photos, very fast.' } },
    { id: 'j9', requester: 'Yuna · Seoul', address: '2/15 Montague Rd', suburb: 'South Brisbane', rent: 600, date: addDays(-6), time: '11:30', agent: 'Place South Brisbane', tier: 'standard', notes: '', status: 'completed', km: 0.6, applicants: ['m1'], mateId: 'm1', paid: true, review: { stars: 4, text: 'Friendly and explained everything clearly.' } },
  ];
}
