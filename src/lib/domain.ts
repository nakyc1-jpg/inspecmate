// 도메인 모델과 예시 데이터.
// 가격, 수수료, 출시 도시는 2026-12-03 확정된 값입니다.
// 대상(임대 인스펙션만)은 아직 확정 전입니다.

export type TierId = 'basic' | 'standard' | 'premium';
export type Status = 'open' | 'assigned' | 'checked_in' | 'reported' | 'completed' | 'disputed' | 'cancelled';
export type Tone = 'amber' | 'blue' | 'green' | 'grey' | 'red';

export interface Tier { id: TierId; name: string; price: number; desc: string; tag?: string }
export interface Mate { id: string; name: string; rating: number; done: number; langs: string; badges: BadgeId[]; color: string; bio: string }
export type BadgeId = 'id' | 'police' | 'abn';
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
  km: number;
  applicants: string[];
  mateId?: string;
  checkIn?: { time: string; note: string };
  report?: Report;
  review?: { stars: number; text: string };
}

// 확정값: 가격(AUD, GST 포함)과 플랫폼 수수료 20%, 출시 도시 Brisbane
export const TIERS: Tier[] = [
  { id: 'basic', name: '기본', price: 49, desc: '체크리스트 + 사진 20장 이상' },
  { id: 'standard', name: '표준', price: 69, desc: '기본 + 영상 워크스루', tag: '가장 많이 선택' },
  { id: 'premium', name: '프리미엄', price: 89, desc: '표준 + 라이브 영상통화 + 신청서 준비' },
];
export const FEE = 0.2;
export const LAUNCH_CITY = 'Brisbane';

export const tierOf = (id: TierId) => TIERS.find(t => t.id === id)!;
export const payout = (job: Job) => +(tierOf(job.tier).price * (1 - FEE)).toFixed(2);

export const CHECK_ITEMS = [
  { id: 'exterior', label: '외관·출입구' },
  { id: 'kitchen', label: '주방·가전' },
  { id: 'bath', label: '욕실·수압' },
  { id: 'mould', label: '곰팡이·누수' },
  { id: 'light', label: '채광·환기' },
  { id: 'noise', label: '소음' },
  { id: 'parking', label: '주차·보관' },
  { id: 'area', label: '주변 환경' },
] as const;

export const BADGE: Record<BadgeId, string> = { id: '신원 인증', police: '신원조회', abn: 'ABN' };

export const MATES: Record<string, Mate> = {
  m1: { id: 'm1', name: 'Jiwoo Park', rating: 4.9, done: 42, langs: '한국어 · English', badges: ['id', 'police', 'abn'], color: '#1F5EFF', bio: 'South Brisbane 거주 3년차. 수압, 곰팡이, 소음은 꼭 영상으로 남겨요.' },
  m2: { id: 'm2', name: 'Daniel Nguyen', rating: 4.8, done: 31, langs: 'English · Tiếng Việt', badges: ['id', 'abn'], color: '#127F4D', bio: '부동산 사진 촬영 경력 2년. 주말·저녁 가능.' },
  m3: { id: 'm3', name: 'Sophie Lee', rating: 4.7, done: 12, langs: '한국어 · English', badges: ['id'], color: '#9A6300', bio: 'UQ 대학원생. Toowong, St Lucia 주변 빠른 배정 가능.' },
};
export const ME_MATE = 'm1'; // 데모: Mate 모드의 현재 사용자

export const STATUS: Record<Status, { label: string; tone: Tone; step: number }> = {
  open: { label: '매칭 대기', tone: 'amber', step: 1 },
  assigned: { label: 'Mate 배정', tone: 'blue', step: 2 },
  checked_in: { label: '현장 도착', tone: 'blue', step: 3 },
  reported: { label: '리포트 도착', tone: 'green', step: 4 },
  completed: { label: '완료', tone: 'grey', step: 5 },
  disputed: { label: '검토 중', tone: 'red', step: 4 },
  cancelled: { label: '취소됨', tone: 'grey', step: 0 },
};
export const STEP_LABELS = ['요청', '배정', '체크인', '리포트', '완료'];
export const ACTIVE_MATE_STATUSES: Status[] = ['assigned', 'checked_in', 'reported', 'disputed'];

/* 날짜 유틸 */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const WD = ['일', '월', '화', '수', '목', '금', '토'];
export function fmtDate(s: string) {
  const d = new Date(s + 'T00:00');
  const diff = Math.round((d.getTime() - new Date(iso(new Date()) + 'T00:00').getTime()) / 864e5);
  const base = `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`;
  if (diff === 0) return `오늘 · ${base}`;
  if (diff === 1) return `내일 · ${base}`;
  return base;
}
export const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const money = (n: number) => `A$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/* 예시 데이터 */
export function seedJobs(): Job[] {
  const photos = (labels: string[]): Photo[] => labels.map(label => ({ label }));
  return [
    { id: 'j1', mine: true, requester: '나', address: '12/48 Grey St', suburb: 'South Brisbane', rent: 720, date: addDays(-1), time: '11:15', agent: 'Ray White South Brisbane · Emma', tier: 'standard', notes: '세탁기 연결부와 발코니 방향 확인 부탁드려요.', status: 'reported', km: 1.2, applicants: ['m2', 'm3'], mateId: 'm2',
      checkIn: { time: '11:09', note: '매물 반경 30m 이내 확인' },
      report: {
        scores: { exterior: 4, kitchen: 5, bath: 4, mould: 3, light: 5, noise: 3, parking: 4, area: 5 },
        notes: {
          bath: '수압 좋음. 환풍기에서 약간의 소음.',
          mould: '욕실 천장 모서리에 작은 얼룩 1곳 (사진 6). 중개인은 입주 전 처리 예정이라고 함.',
          noise: 'Grey St 쪽 창문을 닫으면 대화하기 편한 수준. 열면 버스 소리가 들림.',
          light: '거실 북향, 오후 1시 기준 조명 없이 충분히 밝음.',
          parking: '지하 1대 + 창고 케이지 있음.',
        },
        photos: photos(['거실', '주방', '침실 1', '침실 2', '욕실', '욕실 천장', '발코니', '세탁실', '주차장']),
        summary: '전체적으로 관리 상태 좋음. 욕실 천장 얼룩만 입주 전 처리 여부를 확인하면 좋겠습니다. 중개인 Emma에게 신청 링크를 받아 아래에 첨부했어요.',
        appLink: 'apply.example.com/12-48-grey-st',
        submittedAt: '11:52',
      } },
    { id: 'j2', mine: true, requester: '나', address: '5 Sylvan Rd', suburb: 'Toowong', rent: 560, date: addDays(2), time: '16:30', agent: 'Place Toowong · Marcus', tier: 'basic', notes: '대학교까지 버스 정류장 거리도 봐주세요.', status: 'open', km: 2.4, applicants: ['m3', 'm2'] },
    { id: 'j3', mine: true, requester: '나', address: '3/17 Merthyr Rd', suburb: 'New Farm', rent: 650, date: addDays(-9), time: '10:00', agent: 'McGrath New Farm · Lily', tier: 'basic', notes: '', status: 'completed', km: 3.1, applicants: ['m1'], mateId: 'm1',
      checkIn: { time: '09:55', note: '매물 반경 20m 이내 확인' },
      report: { scores: { exterior: 4, kitchen: 3, bath: 4, mould: 5, light: 4, noise: 4, parking: 2, area: 5 }, notes: { parking: '전용 주차 없음, 길가 주차만 가능.' }, photos: photos(['거실', '주방', '욕실']), summary: '조용한 골목. 주차가 가장 큰 단점입니다.', appLink: 'apply.example.com/3-17-merthyr', submittedAt: '10:31' },
      review: { stars: 5, text: '영상까지 꼼꼼하게 찍어주셔서 직접 본 것 같았어요.' } },
    { id: 'j4', requester: 'Hannah · 서울에서 이주 예정', address: '807/31 Musk Ave', suburb: 'Kelvin Grove', rent: 610, date: addDays(1), time: '10:00', agent: 'LJ Hooker Kelvin Grove', tier: 'premium', notes: '라이브 영상통화로 같이 보고 싶어요.', status: 'open', km: 2.1, applicants: [] },
    { id: 'j5', requester: 'Lucas · Sydney', address: '22 Ross St', suburb: 'Paddington', rent: 780, date: addDays(3), time: '12:45', agent: 'Belle Property Paddington', tier: 'standard', notes: '언덕 경사, 계단 수 확인 부탁드립니다.', status: 'open', km: 3.4, applicants: ['m2'] },
    { id: 'j6', requester: 'Mei · Melbourne', address: '14 Park Rd', suburb: 'Milton', rent: 540, date: addDays(2), time: '09:30', agent: 'Ray White Milton', tier: 'basic', notes: '', status: 'open', km: 1.6, applicants: [] },
    { id: 'j7', requester: 'Sora · Gold Coast', address: '6/90 Vulture St', suburb: 'West End', rent: 590, date: addDays(0), time: '15:00', agent: 'Urban Property West End · Josh', tier: 'standard', notes: '강아지 키울 예정이라 마당 펜스 상태 봐주세요.', status: 'assigned', km: 0.8, applicants: ['m1'], mateId: 'm1' },
    { id: 'j8', requester: 'Ken · Perth', address: '41 Dornoch Tce', suburb: 'Highgate Hill', rent: 690, date: addDays(-4), time: '13:00', agent: 'Ray White West End', tier: 'basic', notes: '', status: 'completed', km: 1.9, applicants: ['m1'], mateId: 'm1', review: { stars: 5, text: 'Great photos, very fast.' } },
    { id: 'j9', requester: 'Yuna · Seoul', address: '2/15 Montague Rd', suburb: 'South Brisbane', rent: 600, date: addDays(-6), time: '11:30', agent: 'Place South Brisbane', tier: 'standard', notes: '', status: 'completed', km: 0.6, applicants: ['m1'], mateId: 'm1', review: { stars: 4, text: '친절하게 설명해주셨어요.' } },
  ];
}
