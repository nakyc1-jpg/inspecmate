// 도메인 모델과 예시 데이터. 화면 문구는 i18n.ts에 있습니다.
// 가격, 수수료 20%, 출시 도시(Brisbane), 대상(우선 임대만)은 2026-12-03 확정된 값입니다.

export type TierId = 'basic' | 'standard' | 'premium';
export type Status = 'open' | 'assigned' | 'checked_in' | 'reported' | 'completed' | 'disputed' | 'cancelled';
export type Tone = 'amber' | 'blue' | 'green' | 'grey' | 'red';
export type BadgeId = 'id' | 'police' | 'abn';

export interface Tier { id: TierId; price: number; popular?: boolean }
export interface Mate { id: string; name: string; rating: number; done: number; langs: string; badges: BadgeId[]; color: string; bio: { en: string; ko: string } }
/** area: 사진이 속한 공간 id (예: 'bedroom-2'). 없으면 '기타 사진' */
export interface Photo { uri?: string; label: string; area?: string }
export interface Report {
  /** 공간·항목 id → 1~5점 (5가 가장 좋음). 공간 id는 'kitchen', 'bedroom-2'처럼 종류-번호 */
  scores: Record<string, number>;
  notes: Record<string, string>;
  photos: Photo[];
  summary: string;
  appLink: string;
  submittedAt: string;
  /** 의뢰인이 확인하지 않으면 자동 확정되는 시각 (현지 날짜 YYYY-MM-DD, 시각 HH:mm) */
  autoConfirm?: { date: string; time: string };
  /** Standard·Premium 워크스루 영상. uri: 기기 파일(작성 중) 또는 서명 URL(보기). 데모는 uri 없음 */
  video?: ReportVideo;
}
export interface ReportVideo { uri?: string; seconds?: number; mimeType?: string; fileName?: string }
/** Premium 영상통화: 의뢰인이 알려준 앱과 번호/이메일 */
export type CallApp = 'whatsapp' | 'facetime';
export interface CallContact { app: CallApp; handle: string }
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
  /** 집 사진 (매물 링크의 대표 사진 또는 의뢰인이 올린 사진). 없으면 카드에 집 아이콘 */
  photo?: string;
  status: Status;
  /** Mate 기준 거리(km). 실서비스는 Mate의 알림 위치와 매물 좌표로 화면에서 계산 */
  km?: number;
  /** 매물 좌표 (서버가 주소로 찾아 저장. 못 찾았으면 없음) */
  lat?: number;
  lng?: number;
  applicants: string[];
  mateId?: string;
  /** 의뢰인이 Mate를 선택하면서 결제했는지. 결제 금액은 리포트 확인 전까지 보관(에스크로). */
  paid?: boolean;
  /** distanceM: 서버가 확인한 매물까지 거리(m). 없으면 note만 표시 */
  checkIn?: { time: string; note: string; distanceM?: number | null };
  report?: Report;
  review?: { stars: number; text: string };
  /** 상대방이 보낸 마지막 채팅 메시지 시각 (ISO). 새 메시지 표시용 */
  lastMessageAt?: string;
  /** 의뢰가 완료된 시각 (ISO). 완료 7일 뒤 채팅이 닫힙니다 */
  completedAt?: string;
  /** Premium 영상통화 연락처. 의뢰인 본인과, 점검 전·점검 중인 담당 Mate에게만 옵니다 */
  callContact?: CallContact;
}

// 확정값: 가격(AUD, GST 포함), 플랫폼 수수료, 출시 도시
export const TIERS: Tier[] = [
  { id: 'basic', price: 49 },
  { id: 'standard', price: 69 }, // '가장 많이 선택' 배지는 출시 후 실제 데이터가 생기면 popular: true로
  { id: 'premium', price: 89 },
];
export const FEE = 0.2;
export const LAUNCH_CITY = 'Brisbane';

export const tierOf = (id: TierId) => TIERS.find(t => t.id === id)!;
/** 워크스루 영상이 포함된 등급 (Standard, Premium) */
export const hasVideo = (id: TierId) => id !== 'basic';
/** 라이브 영상통화가 포함된 등급 (Premium). 출시 때는 WhatsApp/FaceTime으로 통화 */
export const hasCall = (id: TierId) => id === 'premium';
/*
 * 워크스루 영상 제한 (저장 비용 관리). 크기 한도는 DB의 report-videos 버킷(50MB)과 같아야 합니다.
 * 권장 길이 1~3분, 허용 15초~3분 30초.
 */
export const VIDEO = { MIN_SEC: 15, MAX_SEC: 210, MAX_MB: 50 };

/*
 * 할인 (2026-12-06 YC 결정). 할인은 플랫폼 수수료에서 부담하고 Mate는 언제나 원래 가격의 80%를 받습니다.
 * - 3회 묶음권: 같은 등급 3회를 10% 할인해 미리 결제. 쿠폰은 산 날로부터 1년 동안, 같은 등급 의뢰에만 사용.
 * - 신규 가입 쿠폰: 첫 예약을 카드로 결제할 때 자동 10% 할인 (1인 1회, 묶음권과 중복 안 됨).
 * 실제 금액은 서버(DB 가격표 + 할인율)가 계산하고, 여기 값은 화면 표시용입니다.
 */
export const BUNDLE_SIZE = 3;
export const BUNDLE_DISCOUNT = 0.1;
export const WELCOME_DISCOUNT = 0.1;
const cents = (n: number) => Math.round(n * 100) / 100;
/** 묶음권 총액 (예: Standard 3회 207 → 186.30) */
export const bundlePrice = (id: TierId) => cents(tierOf(id).price * BUNDLE_SIZE * (1 - BUNDLE_DISCOUNT));
/** 신규 쿠폰 적용 금액 */
export const welcomePrice = (id: TierId) => cents(tierOf(id).price * (1 - WELCOME_DISCOUNT));

/** 묶음권 쿠폰 1장 */
export interface Credit { id: string; tier: TierId; expiresAt: string }
/** 내 할인 현황: 신규 쿠폰 대상 여부 + 사용 가능한 묶음권 쿠폰 (유효기간 빠른 순) */
export interface Promos { welcome: boolean; credits: Credit[] }
export const payout = (job: Job) => +(tierOf(job.tier).price * (1 - FEE)).toFixed(2);

/*
 * 리포트 구조 (DB 변경 없이 scores/notes의 키로 표현)
 * - 공간(ROOM_KINDS): 방마다 점수·메모·사진. 침실·욕실·거실은 여러 개 추가 가능 ('bedroom-1', 'bedroom-2' ...)
 * - 집 전체 항목(PROPERTY_CHECKS): 곰팡이·채광·소음·주차·주변 환경
 * 점수는 1 = 문제 많음, 3 = 보통, 5 = 아주 좋음/문제 없음
 */
export const ROOM_KINDS = ['exterior', 'living', 'kitchen', 'bedroom', 'bathroom', 'laundry', 'outdoor'] as const;
export type RoomKind = (typeof ROOM_KINDS)[number];
/** 여러 개 추가할 수 있는 공간 (번호가 붙음) */
export const MULTI_ROOMS: RoomKind[] = ['bedroom', 'bathroom', 'living'];
export const DEFAULT_ROOMS = ['exterior', 'living', 'kitchen', 'bedroom-1', 'bathroom-1'];
export const PROPERTY_CHECKS = ['mould', 'light', 'noise', 'parking', 'area'] as const;
/** 예전 리포트의 항목 id (화면 표시용) */
const LEGACY_ROOMS: Record<string, RoomKind> = { bath: 'bathroom' };

export const roomKind = (id: string): RoomKind | undefined => {
  const k = id.split('-')[0];
  return (ROOM_KINDS as readonly string[]).includes(k) ? (k as RoomKind) : LEGACY_ROOMS[id];
};
export const roomNum = (id: string) => Number(id.split('-')[1]) || 0;
export const isPropertyCheck = (id: string) => (PROPERTY_CHECKS as readonly string[]).includes(id);
/** 공간을 종류 순서(외관 → 거실 → 주방 → 침실 → 욕실 ...)와 번호 순으로 정렬 */
export const sortRooms = (ids: string[]) =>
  [...ids].sort((a, b) => ROOM_KINDS.indexOf(roomKind(a)!) - ROOM_KINDS.indexOf(roomKind(b)!) || roomNum(a) - roomNum(b));
/** 새로 추가할 공간 id. 예: 침실이 2개면 'bedroom-3' */
export const nextRoomId = (rooms: string[], kind: RoomKind) => {
  if (!MULTI_ROOMS.includes(kind)) return kind;
  const nums = rooms.filter(r => roomKind(r) === kind).map(r => roomNum(r) || 1);
  return `${kind}-${(nums.length ? Math.max(...nums) : 0) + 1}`;
};

export const MATES: Record<string, Mate> = {
  m1: { id: 'm1', name: 'Jiwoo Park', rating: 4.9, done: 42, langs: 'Korean · English', badges: ['id', 'police', 'abn'], color: '#0F6B5C',
    bio: { en: 'Lived in South Brisbane for 3 years. Always checks water pressure, mould and noise.', ko: 'South Brisbane 거주 3년차. 수압, 곰팡이, 소음은 꼭 확인해요.' } },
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
  return [
    { id: 'j1', mine: true, requester: 'Me', address: '12/48 Grey St', suburb: 'South Brisbane', rent: 720, date: addDays(-1), time: '11:15', agent: 'Ray White South Brisbane · Emma', tier: 'standard', notes: 'Please check the washing machine connection and which way the balcony faces.', status: 'reported', km: 1.2, applicants: ['m2', 'm3'], mateId: 'm2', paid: true,
      checkIn: { time: '11:09', note: 'within 30 m of the property' },
      report: {
        scores: { exterior: 4, living: 5, kitchen: 5, 'bedroom-1': 4, 'bedroom-2': 4, 'bathroom-1': 4, laundry: 4, outdoor: 5, mould: 3, light: 5, noise: 3, parking: 4, area: 5 },
        notes: {
          'bedroom-2': 'Smaller room, fits a queen bed. Built-in wardrobe.',
          'bathroom-1': 'Good water pressure. Exhaust fan is a little noisy.',
          mould: 'One small mark in the bathroom ceiling corner (see Bathroom photos). Agent says it will be treated before move-in.',
          noise: 'Easy to talk with the Grey St windows closed. Buses are audible with them open.',
          light: 'Living room faces north. Bright without lights at 1 pm.',
          parking: 'One basement car space plus a storage cage.',
        },
        photos: [
          { label: 'Living', area: 'living' }, { label: 'Kitchen', area: 'kitchen' }, { label: 'Bedroom 1', area: 'bedroom-1' },
          { label: 'Bedroom 2', area: 'bedroom-2' }, { label: 'Bathroom', area: 'bathroom-1' }, { label: 'Bath ceiling', area: 'bathroom-1' },
          { label: 'Balcony', area: 'outdoor' }, { label: 'Laundry', area: 'laundry' }, { label: 'Car park' },
        ],
        summary: 'Well kept overall. Worth confirming the bathroom ceiling mark is fixed before move-in. I got the application link from Emma and attached it below.',
        appLink: 'apply.example.com/12-48-grey-st',
        submittedAt: '11:52',
        video: { seconds: 128 },
      } },
    { id: 'j2', mine: true, requester: 'Me', address: '5 Sylvan Rd', suburb: 'Toowong', rent: 560, date: addDays(2), time: '16:30', agent: 'Place Toowong · Marcus', tier: 'basic', notes: 'How far is the nearest bus stop to UQ?', status: 'open', km: 2.4, applicants: ['m3', 'm2'] },
    { id: 'j10', mine: true, requester: 'Me', address: '9/120 Wickham Tce', suburb: 'Spring Hill', rent: 680, date: addDays(1), time: '14:00', agent: 'Ray White Spring Hill · Chloe', tier: 'premium', notes: 'Please show me the view from the balcony on the call.', status: 'assigned', km: 1.1, applicants: ['m1'], mateId: 'm1', paid: true },
    { id: 'j3', mine: true, requester: 'Me', address: '3/17 Merthyr Rd', suburb: 'New Farm', rent: 650, date: addDays(-9), time: '10:00', agent: 'McGrath New Farm · Lily', tier: 'basic', notes: '', status: 'completed', km: 3.1, applicants: ['m1'], mateId: 'm1', paid: true,
      checkIn: { time: '09:55', note: 'within 20 m of the property' },
      report: { scores: { exterior: 4, living: 4, kitchen: 3, 'bedroom-1': 4, 'bathroom-1': 4, mould: 5, light: 4, noise: 4, parking: 2, area: 5 }, notes: { parking: 'No off-street parking, street parking only.' }, photos: [{ label: 'Living', area: 'living' }, { label: 'Kitchen', area: 'kitchen' }, { label: 'Bathroom', area: 'bathroom-1' }], summary: 'Quiet street. Parking is the biggest downside.', appLink: 'apply.example.com/3-17-merthyr', submittedAt: '10:31' },
      review: { stars: 5, text: 'The report was so thorough it felt like I was there.' } },
    { id: 'j4', requester: 'Hannah · moving from Seoul', address: '807/31 Musk Ave', suburb: 'Kelvin Grove', rent: 610, date: addDays(1), time: '10:00', agent: 'LJ Hooker Kelvin Grove', tier: 'premium', notes: "I'd like to join on a live video call.", status: 'open', km: 2.1, applicants: [] },
    { id: 'j5', requester: 'Lucas · Sydney', address: '22 Ross St', suburb: 'Paddington', rent: 780, date: addDays(3), time: '12:45', agent: 'Belle Property Paddington', tier: 'standard', notes: 'How steep is the hill, and how many steps to the door?', status: 'open', km: 3.4, applicants: ['m2'] },
    { id: 'j6', requester: 'Mei · Melbourne', address: '14 Park Rd', suburb: 'Milton', rent: 540, date: addDays(2), time: '09:30', agent: 'Ray White Milton', tier: 'basic', notes: '', status: 'open', km: 1.6, applicants: [] },
    { id: 'j7', requester: 'Sora · Gold Coast', address: '6/90 Vulture St', suburb: 'West End', rent: 590, date: addDays(0), time: '15:00', agent: 'Urban Property West End · Josh', tier: 'standard', notes: "I'm getting a dog, so please check the yard fence.", status: 'assigned', km: 0.8, applicants: ['m1'], mateId: 'm1', paid: true },
    { id: 'j8', requester: 'Ken · Perth', address: '41 Dornoch Tce', suburb: 'Highgate Hill', rent: 690, date: addDays(-4), time: '13:00', agent: 'Ray White West End', tier: 'basic', notes: '', status: 'completed', km: 1.9, applicants: ['m1'], mateId: 'm1', paid: true, review: { stars: 5, text: 'Great photos, very fast.' } },
    { id: 'j9', requester: 'Yuna · Seoul', address: '2/15 Montague Rd', suburb: 'South Brisbane', rent: 600, date: addDays(-6), time: '11:30', agent: 'Place South Brisbane', tier: 'standard', notes: '', status: 'completed', km: 0.6, applicants: ['m1'], mateId: 'm1', paid: true, review: { stars: 4, text: 'Friendly and explained everything clearly.' } },
  ];
}

/** 두 좌표 사이 거리(km), 소수 첫째 자리 */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(a)) * 10) / 10;
}

/** 새 의뢰 알림 범위: 먼저 NEAR_KM 안, 지원자가 없으면 EXPAND_MIN분 뒤 FAR_KM까지 (DB의 job_alert_* 함수와 같은 값) */
export const ALERT = { NEAR_KM: 5, FAR_KM: 10, EXPAND_MIN: 30 };
