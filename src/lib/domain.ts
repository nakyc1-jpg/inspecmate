// 도메인 모델과 예시 데이터. 화면 문구는 i18n.ts에 있습니다.
import { defaultRooms, type Answer, type Checklist } from './checklist';
// 가격, 수수료 20%, 출시 도시(Brisbane), 대상(우선 임대만)은 2026-12-03 확정된 값입니다.

export type TierId = 'basic' | 'standard' | 'premium';
export type Status = 'open' | 'assigned' | 'checked_in' | 'reported' | 'completed' | 'disputed' | 'cancelled';
export type Tone = 'amber' | 'blue' | 'green' | 'grey' | 'red';
export type BadgeId = 'id' | 'police' | 'abn';

/** Mate가 할 수 있는 언어 (말하는 언어. 앱 화면 언어와는 별개). 순서대로 화면에 보여요 */
export const SPOKEN = ['en', 'ko', 'ja', 'zh', 'es'] as const;
export type SpokenId = (typeof SPOKEN)[number];
const SPOKEN_NAMES: Record<string, SpokenId> = { english: 'en', korean: 'ko', japanese: 'ja', chinese: 'zh', mandarin: 'zh', cantonese: 'zh', spanish: 'es' };
/** DB의 mate_langs('en,ko'). 예전 값('English', 'Korean · English')도 읽어요 */
export function parseSpoken(v?: string | null): SpokenId[] {
  const set = new Set<SpokenId>();
  (v ?? '').split(/[,·/;|]+/).map(x => x.trim().toLowerCase()).filter(Boolean).forEach(x => {
    const id = (SPOKEN as readonly string[]).includes(x) ? (x as SpokenId) : SPOKEN_NAMES[x];
    if (id) set.add(id);
  });
  return SPOKEN.filter(x => set.has(x));
}
export const isSpoken = (v: unknown): v is SpokenId => typeof v === 'string' && (SPOKEN as readonly string[]).includes(v);
/** 이 Mate가 의뢰인이 원하는 언어 중 하나라도 하는지 (원하는 언어가 없으면 false) */
export const speaksAny = (langs: SpokenId[], prefs?: SpokenId[]) => !!prefs?.some(l => langs.includes(l));
/** 의뢰인이 의뢰를 고칠 수 있는지: Mate 선택 전(open)과 결제 뒤 점검 전(assigned)만. 서버(update_job)도 같은 규칙 */
export const canEdit = (j: { status: string; mine?: boolean }) => j.status === 'open' || j.status === 'assigned';
/** ISO 시각 → 이 기기 기준 날짜 'YYYY-MM-DD' */
export const localDay = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** 거주 인원 최대값 (성인·아이 각각) */
/** 예약 뒤 취소 이유: 의뢰인(24시간 전) / 의뢰인(24시간 안) / Mate / 노쇼 */
export type CancelReason = 'client' | 'client_late' | 'mate' | 'no_show' | 'client_open' | 'agent_refused' | 'reschedule';
/** 중개인 거부 신고: 촬영만 거부(filming) / 입장까지 거부(entry). 관리자가 승인하면 환불·지급 (2026-12-25 YC) */
export type RefusalKind = 'filming' | 'entry';
export interface Refusal {
  kind: RefusalKind; status: 'pending' | 'approved' | 'rejected'; agentName: string; agency: string; reason: string; at: string;
  refundCents?: number; mateCents?: number; adminNote?: string;
  /** 입장 거부 보상 송금 상태 (Inspecto → Mate). paid가 아니면 아직 받은 돈이 아니에요 */
  compStatus?: 'none' | 'pending' | 'paid' | 'failed';
}
/** 촬영만 거부: 의뢰인 25% 환불, Mate는 나머지의 80%. 입장 거부: 의뢰인 100% 환불, Mate에게 가격의 50% (Inspecto 부담) */
export const REFUSAL = { FILMING_REFUND: 0.25, ENTRY_MATE_SHARE: 0.5 } as const;
/** 사진·영상 없이 리포트를 낼 수 있는지 (촬영 거부 신고가 검토 중이거나 승인됨) */
export const filmingRefused = (j: Job) => j.refusal?.kind === 'filming' && j.refusal.status !== 'rejected';
/** 입장 거부 신고가 검토 중이거나 승인됨 → 리포트 없음 */
export const entryRefused = (j: Job) => j.refusal?.kind === 'entry' && j.refusal.status !== 'rejected';
/** 왜 취소했는지 (2026-12-23 YC: 취소 이유 모으기). 관리자 화면 '취소 내역'에서 봐요 */
export const CLIENT_CANCEL_WHY = ['found_home', 'not_interested', 'self', 'agent_changed', 'schedule', 'no_mate', 'mistake', 'other'] as const;
export const MATE_CANCEL_WHY = ['sick', 'schedule', 'far', 'agent', 'other'] as const;
export type CancelWhy = typeof CLIENT_CANCEL_WHY[number] | typeof MATE_CANCEL_WHY[number];
export const CANCEL_NOTE_MAX = 300;
/** 24시간 안 의뢰인 취소: 75% 환불, 나머지 25%는 평소처럼 나눠 Mate는 원래 받을 금액의 25% (약관, 2027-01-02 YC) */
export const LATE_CANCEL_HOURS = 24;
export const NO_SHOW_AFTER_MIN = 60;
/** 인스펙션 시작 시각(ms). 브리즈번 시간(UTC+10)으로 저장돼 있어요 */
export const inspectStartMs = (j: Pick<Job, 'date' | 'time'>) => new Date(`${j.date}T${/^\d{2}:\d{2}$/.test(j.time) ? j.time : '00:00'}:00+10:00`).getTime();
/** 일정 변경이 거절돼 취소할 때: 변경을 요청한 시각이 원래 인스펙션 24시간 안이면 75% 환불 (2026-12-28 YC) */
export const isLateReschedule = (j: Pick<Job, 'date' | 'time' | 'resched'>) =>
  inspectStartMs(j) - (j.resched?.at ? Date.parse(j.resched.at) : Date.now()) < LATE_CANCEL_HOURS * 3600e3;
export const isLateCancel = (j: Pick<Job, 'date' | 'time'>, now = Date.now()) => inspectStartMs(j) - now < LATE_CANCEL_HOURS * 3600e3;
export const canReportNoShow = (j: Pick<Job, 'date' | 'time' | 'status'>, now = Date.now()) =>
  j.status === 'assigned' && now >= inspectStartMs(j) + NO_SHOW_AFTER_MIN * 60e3;

/** Top Mate 배지: 별점 4.8 이상 + 완료 10건 이상 (2026-12-23 YC) */
export const TOP_MATE = { rating: 4.8, done: 10 };
/** 노쇼·늦은 취소 조치 (supabase_mate_reliability.sql 과 같은 숫자) */
export const STRIKE_DAYS = 90;
export const recentNoShow = (m: Pick<Mate, 'lastNoShowAt'>, now = Date.now()) =>
  !!m.lastNoShowAt && now - new Date(m.lastNoShowAt).getTime() < STRIKE_DAYS * 86400e3;
/** Top Mate: 별점·완료 건수 + 최근 90일 노쇼 없음 */
export const isTopMate = (m: Pick<Mate, 'rating' | 'done' | 'lastNoShowAt'>) =>
  m.rating >= TOP_MATE.rating && m.done >= TOP_MATE.done && !recentNoShow(m);
/** 약속 지킴률: 완료 / (완료 + 노쇼·Mate 취소). 기록이 없으면 null */
export function promiseRate(m: Pick<Mate, 'done' | 'broken'>): { pct: number; kept: number; total: number } | null {
  const kept = m.done ?? 0;
  const total = kept + (m.broken ?? 0);
  if (total <= 0) return null;
  return { pct: Math.floor((kept / total) * 100), kept, total };
}
export interface MateReview { stars: number; text: string; at: string }
/** 데모용 리뷰 */
export const DEMO_REVIEWS: Record<string, MateReview[]> = {
  m1: [
    { stars: 5, text: 'Super detailed photos of every room. Felt like I was there.', at: '2026-12-02' },
    { stars: 5, text: '곰팡이 있는 곳까지 꼼꼼하게 찍어 줘서 결정하기 쉬웠어요.', at: '2026-11-21' },
  ],
  m2: [{ stars: 5, text: 'Quick and clear report. Asked the agent all my questions.', at: '2026-11-28' }],
  m3: [],
};
/** 리포트 신청 링크 칸: 중개인이 의뢰인에게 직접 보낸다는 표시 */
export const APP_LINK_DIRECT = 'DIRECT';
export const MAX_OCCUPANTS = 10;

export interface Tier { id: TierId; price: number; popular?: boolean }
export interface Mate { id: string; name: string; rating: number; done: number; /** 할 수 있는 언어 코드 (SPOKEN) */ langs: SpokenId[]; badges: BadgeId[]; color: string; bio: { en: string; ko: string };
  /** 노쇼·Mate 취소 건수 (관리자가 지운 건 빼고) */ broken?: number; /** 마지막 노쇼 시각 */ lastNoShowAt?: string }
/** area: 사진이 속한 공간 id (예: 'bedroom-2'). 없으면 '기타 사진' */
/** area: 사진이 속한 공간 id (예: 'bedroom-2'). 없으면 '기타 사진'. shot: 추천 촬영 항목 id, item: 연결된 문제 항목 ('<공간>.<항목>') */
export interface Photo { uri?: string; label: string; area?: string; shot?: string; item?: string; at?: string }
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
  /** 방별 체크리스트 (리포트 v2). 없으면 예전 리포트 */
  checklist?: Checklist;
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
  /** 목록에서 고른 Suburb의 우편번호 (supabase_suburb_postcode.sql 뒤, 예전 의뢰는 없음) */
  postcode?: string;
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
  /** 의뢰를 고친 뒤 아직 다시 확인 안 한 지원자: Mate id → 바뀐 것 ('when' | 'address' | 'tier' | 'bedrooms') */
  reconfirm?: Record<string, string[]>;
  /** 결제 뒤 일정 변경 요청: pending = 담당 Mate 답 기다림, declined = Mate가 못 간다고 함 */
  resched?: { date: string; time: string; state: 'pending' | 'declined'; at?: string };
  mateId?: string;
  /** 의뢰인이 Mate를 선택하면서 결제했는지. 결제 금액은 리포트 확인 전까지 보관(에스크로). */
  paid?: boolean;
  /** distanceM: 서버가 확인한 매물까지 거리(m). 없으면 note만 표시 */
  checkIn?: { time: string; note: string; distanceM?: number | null };
  report?: Report;
  review?: { stars: number; text: string };
  /** 상대방이 보낸 마지막 채팅 메시지 시각 (ISO). 새 메시지 표시용 */
  lastMessageAt?: string;
  /** 이 채팅을 마지막으로 읽은 시각 (ISO, 서버 기록). 다른 기기에서 읽은 것도 반영돼요 */
  readAt?: string;
  /** 의뢰가 완료된 시각 (ISO). 완료 7일 뒤 채팅이 닫힙니다 */
  completedAt?: string;
  /** Premium 영상통화 연락처. 의뢰인 본인과, 점검 전·점검 중인 담당 Mate에게만 옵니다 */
  callContact?: CallContact;
  /** 인스펙션 대리 확인서 서명 (의뢰인이 적은 이름·시각). 의뢰인 본인과 결제 뒤 담당 Mate에게만 옵니다. 없으면 아직 서명 전 */
  authority?: { name: string; signedAt: string; /** 서명한 확인서 문구 버전 (job_authorities.wording_version) */ version?: string };
  /** 중개인 거부 신고 (Mate가 현장에서). 의뢰인·담당 Mate에게만 옵니다 */
  refusal?: Refusal;
  /** 의뢰인 24시간 안 취소로 Mate가 받는 보상 (Mate 본인에게만, my_cancel_payouts). paid = 송금 끝 */
  lateComp?: { amount: number; paid: boolean };
  /** 매물 유형·방 개수 (의뢰 등록 때 입력. 예전 의뢰는 없음) */
  propertyType?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking?: number;
  /** 의뢰인이 고른 "꼭 봐 줬으면 하는 것" (checklist.ts PRIORITIES) */
  priorities?: string[];
  /** 의뢰인이 원하는 Mate 언어 (여러 개 가능, 없으면 상관없음). DB jobs.pref_lang에 'ko,ja' 처럼 저장 */
  prefLangs?: SpokenId[];
  /** 거주 예정 인원 (선택). 성인·아이 수. 0이거나 없으면 입력 안 함 */
  adults?: number;
  children?: number;
  /** 의뢰인이 등록 뒤 내용을 고친 시각 (ISO) */
  editedAt?: string;
  /** 예약(결제) 뒤 취소된 이유 (supabase_booking_cancel.sql 실행 뒤) */
  cancelReason?: CancelReason;
  /** 의뢰인의 문제 제기 (의뢰인 본인과 담당 Mate만). supabase_disputes.sql 실행 전이면 없음 */
  dispute?: Dispute;
  /** 큰 집 추가 요금(A$). 서버가 침실 수로 계산 (supabase_price_extras.sql 실행 뒤) */
  surcharge?: number;
  /** 의뢰인이 올린 금액(A$, 부스트). 100% Mate 몫 */
  boost?: number;
  /** 의뢰 등록·마지막 부스트 시각 (ISO). 부스트는 그 뒤 1시간이 지나야 할 수 있어요 */
  createdAt?: string;
  boostedAt?: string;
  /** Mate 본인에게만: 이 의뢰에 고정된 운영 수수료 (지원할 때 / 결제할 때). 없으면 지금 등급 */
  feeRate?: number;
}

/** 문제 제기 카테고리. no_call은 영상통화가 있는 등급(Premium)에서만 보여요 */
export const DISPUTE_CATEGORIES = ['inaccurate', 'photos', 'priorities', 'no_show', 'no_call', 'other'] as const;
export type DisputeCategory = typeof DISPUTE_CATEGORIES[number];
export interface Dispute {
  category: DisputeCategory;
  details: string;
  /** open: 검토 중, fix_requested: Mate에게 보완 요청, fix_submitted: 보완 제출됨(재검토),
   *  released: Mate에게 지급, partial: 일부 환불 후 지급, refunded: 전액 환불 */
  status: DisputeStatus;
  at: string; // ISO
  adminNote?: string;
  /** 관리자가 Mate에게 보낸 보완 요청과 기한(ISO) */
  fixRequest?: string;
  fixDueAt?: string;
  /** Mate가 보낸 보완 메모·사진 */
  fixNote?: string;
  fixPhotos?: string[];
  fixAt?: string;
  refundPct?: number;
  refundCents?: number;
}
export type DisputeStatus = 'open' | 'fix_requested' | 'fix_submitted' | 'released' | 'partial' | 'refunded';
export const DISPUTE_OPEN: DisputeStatus[] = ['open', 'fix_requested', 'fix_submitted'];

// 확정값: 가격(AUD, GST 포함), 플랫폼 수수료, 출시 도시
export const TIERS: Tier[] = [
  { id: 'basic', price: 59 },
  { id: 'standard', price: 69 }, // '가장 많이 선택' 배지는 출시 후 실제 데이터가 생기면 popular: true로
  { id: 'premium', price: 89 },
];
/** 기본(시작 등급) 운영 수수료. Mate 등급별 수수료는 FEE_TIERS */
export const FEE = 0.2;
/*
 * Mate 등급별 운영 수수료 (2026-12-28 YC 결정). 서버(supabase_mate_fee_tiers.sql)와 같은 숫자예요.
 * 의뢰인 가격은 등급과 상관없이 같고, 수수료를 뺀 나머지를 Mate가 받아요.
 * 최근 90일 안에 노쇼가 있으면 시작 등급 (Top Mate 배지와 같은 기준).
 * 한 의뢰의 수수료는 지원할 때 적어 두고, 결제할 때 (지원할 때, 지금) 중 낮은 쪽으로 고정돼요.
 */
export type FeeTierId = 'start' | 'silver' | 'gold' | 'platinum';
export interface FeeTier { id: FeeTierId; rate: number; done: number; rating: number }
export const FEE_TIERS: FeeTier[] = [
  { id: 'start', rate: 0.2, done: 0, rating: 0 },
  { id: 'silver', rate: 0.18, done: 10, rating: 4.7 },
  { id: 'gold', rate: 0.15, done: 30, rating: 4.8 },
  { id: 'platinum', rate: 0.125, done: 50, rating: 4.8 },
];
export const FEE_MIN = 0.125;
export const feeTier = (id: FeeTierId) => FEE_TIERS.find(t => t.id === id) ?? FEE_TIERS[0];
/** 완료 건수·별점·최근 노쇼로 등급 계산 (화면 표시용, 실제 값은 서버) */
export function feeTierFor(m: Pick<Mate, 'rating' | 'done' | 'lastNoShowAt'>): FeeTier {
  if (recentNoShow(m)) return FEE_TIERS[0];
  return [...FEE_TIERS].reverse().find(t => (m.done ?? 0) >= t.done && (m.rating ?? 0) >= t.rating) ?? FEE_TIERS[0];
}
/** 다음 등급 (플래티넘이면 null) */
export const nextFeeTier = (id: FeeTierId) => FEE_TIERS[FEE_TIERS.findIndex(t => t.id === id) + 1] ?? null;
/** 수수료 % 표시 (0.125 → "12.5") */
export const pctOf = (rate: number) => String(+(rate * 100).toFixed(1));
/** Mate 본인 등급 정보 (my_fee_info). noShowUntil = 노쇼 때문에 시작 등급인 날짜까지 */
export interface FeeInfo { tier: FeeTierId; rate: number; done: number; rating: number; noShowUntil?: string }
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

/*
 * 큰 집 추가 요금·부스트 (2026-12-16 YC 결정). 실제 금액은 서버(supabase_price_extras.sql)가 정하고, 여기 값은 화면 표시용입니다.
 * - 큰 집: 침실 4개 +A$15, 5개 이상 +A$25. 기본 가격처럼 Mate 80% / Inspecto 20%.
 * - 부스트: 등록 1시간 뒤에도 지원한 Mate가 없으면 +A$10 또는 +A$20 (합계). 100% Mate 몫.
 * - 묶음권 쿠폰은 기본 가격만 대신하고, 추가 요금·부스트는 카드로 결제. 신규 10% 할인은 기본 가격에만.
 */
export const surchargeFor = (bedrooms?: number) => (bedrooms ?? 0) >= 5 ? 25 : bedrooms === 4 ? 15 : 0;
export const BOOSTS = [10, 20];
export const BOOST_WAIT_MS = 60 * 60 * 1000;
/** 추가 요금 + 부스트 */
export const extrasOf = (job: Job) => (job.surcharge ?? 0) + (job.boost ?? 0);
/** 의뢰인 결제 금액 (할인 전) */
export const jobPrice = (job: Job) => tierOf(job.tier).price + extrasOf(job);
/** 수수료를 뺀 Mate 몫 (센트 단위 반올림, 서버 create-checkout과 같은 방식) */
export const afterFee = (amount: number, rate: number) => Math.round(Math.round(amount * 100) * (1 - rate)) / 100;
/**
 * Mate 몫: (기본 가격 − 수수료) + (큰 집 추가 요금 − 수수료) + 부스트 100%.
 * 수수료 = 이 의뢰에 고정된 수수료(job.feeRate) → 없으면 내 지금 등급(rate) → 없으면 20%
 */
export const payout = (job: Job, rate?: number) => {
  const r = job.feeRate ?? rate ?? FEE;
  return +(afterFee(tierOf(job.tier).price, r) + afterFee(job.surcharge ?? 0, r) + (job.boost ?? 0)).toFixed(2);
};
/** 부스트를 할 수 있는 때 (ms). 등록(또는 마지막 부스트) 1시간 뒤 */
export const boostReadyAt = (job: Job) => {
  const from = job.boostedAt ?? job.createdAt;
  return from ? new Date(from).getTime() + BOOST_WAIT_MS : 0;
};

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
  m1: { id: 'm1', name: 'Jiwoo Park', rating: 4.9, done: 42, langs: ['en', 'ko'], badges: ['id', 'police', 'abn'], color: '#0F6B5C',
    bio: { en: 'Lived in South Brisbane for 3 years. Always checks water pressure, mould and noise.', ko: 'South Brisbane에 3년째 살고 있어요. 수압, 곰팡이, 소음은 꼭 확인해요.' } },
  m2: { id: 'm2', name: 'Daniel Nguyen', rating: 4.8, done: 31, broken: 1, langs: ['en', 'zh'], badges: ['id', 'abn'], color: '#127F4D',
    bio: { en: 'Two years of real estate photography. Available weekends and evenings.', ko: '부동산 사진 촬영 경력 2년이에요. 주말·저녁에 갈 수 있어요.' } },
  m3: { id: 'm3', name: 'Sophie Lee', rating: 4.7, done: 12, langs: ['en', 'ko', 'ja'], badges: ['id'], color: '#9A6300',
    bio: { en: 'UQ postgrad. Quick to book around Toowong and St Lucia.', ko: 'UQ 대학원생이에요. Toowong, St Lucia 근처라면 빠르게 갈 수 있어요.' } },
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
/** 브리즈번(UTC+10, 서머타임 없음) 오늘 날짜. 체크인은 인스펙션 당일부터 (2026-12-28 YC) */
export const brisbaneToday = () => new Date(Date.now() + 10 * 3600_000).toISOString().slice(0, 10);
export const canCheckInToday = (j: { date: string }) => j.date <= brisbaneToday();
export const money = (n: number) => `A$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/* 예시 데이터 (영어 사용자 대상 서비스라 예시도 영어) */
export function seedJobs(): Job[] {
  return [
    { id: 'j1', mine: true, requester: 'Me', address: '12/48 Grey St', suburb: 'South Brisbane', rent: 720, date: addDays(-1), time: '11:15', agent: 'Ray White South Brisbane · Emma', tier: 'standard', notes: 'Please check the washing machine connection and which way the balcony faces.', status: 'reported', km: 1.2, applicants: ['m2', 'm3'], mateId: 'm2', paid: true,
      checkIn: { time: '11:09', note: 'within 30 m of the property' },
      propertyType: 'apartment', bedrooms: 2, bathrooms: 1, parking: 1, priorities: ['mould', 'aircon', 'quiet'],
      report: {
        scores: { living: 5, kitchen: 5, 'bedroom-1': 4, 'bedroom-2': 4, 'bathroom-1': 3, laundry: 4, outdoor: 5, parking: 4 },
        notes: {
          'bedroom-2': 'Smaller room. A queen bed fits with about 60 cm each side.',
          living: 'Faces north. Bright without lights at 1 pm.',
        },
        photos: [
          { label: 'Living area · Whole room', area: 'living', shot: 'overall' }, { label: 'Kitchen · Whole room', area: 'kitchen', shot: 'overall' },
          { label: 'Bedroom 1 · Whole room', area: 'bedroom-1', shot: 'overall' }, { label: 'Bedroom 2 · Wardrobe', area: 'bedroom-2', shot: 'wardrobe' },
          { label: 'Bathroom 1 · Shower', area: 'bathroom-1', shot: 'shower' }, { label: 'Bathroom 1 · Mould or damp traces', area: 'bathroom-1', item: 'bathroom-1.mould' },
          { label: 'Balcony · View', area: 'outdoor', shot: 'view' }, { label: 'Laundry · Whole room', area: 'laundry', shot: 'overall' },
          { label: 'Parking · Parking', area: 'parking', shot: 'parking' }, { label: 'Whole property · NBN socket', area: 'property', shot: 'nbn' },
        ],
        checklist: demoChecklist(),
        summary: 'Well kept and bright. Main thing to sort out before signing is the mould mark on the bathroom ceiling. Street noise is noticeable with the windows open.',
        appLink: 'apply.example.com/12-48-grey-st',
        submittedAt: '11:52',
        video: { seconds: 128 },
      } },
    { id: 'j2', mine: true, requester: 'Me', address: '5 Sylvan Rd', suburb: 'Toowong', rent: 560, date: addDays(2), time: '16:30', agent: 'Place Toowong · Marcus', tier: 'basic', notes: 'How far is the nearest bus stop to UQ?', status: 'open', km: 2.4, applicants: ['m2', 'm3'], prefLangs: ['ko'] },
    // 큰 집(침실 4개) + 아직 지원자 없음 → 부스트 카드 예시
    { id: 'j11', mine: true, requester: 'Me', address: '27 Jubilee Tce', suburb: 'Bardon', rent: 950, date: addDays(3), time: '09:30', agent: 'Belle Property Bardon · Sam', tier: 'standard', notes: '', status: 'open', km: 3.2, applicants: [], propertyType: 'house', bedrooms: 4, bathrooms: 2, parking: 2, surcharge: 15 },
    { id: 'j10', mine: true, requester: 'Me', address: '9/120 Wickham Tce', suburb: 'Spring Hill', rent: 680, date: addDays(1), time: '14:00', agent: 'Ray White Spring Hill · Chloe', tier: 'premium', notes: 'Please show me the view from the balcony on the call.', status: 'assigned', km: 1.1, applicants: ['m1'], mateId: 'm1', paid: true, propertyType: 'apartment', bedrooms: 1, bathrooms: 1, parking: 1, priorities: ['light'], authority: { name: 'Minji Kim', signedAt: new Date(Date.now() - 2 * 86400_000).toISOString() } },
    { id: 'j3', mine: true, requester: 'Me', address: '3/17 Merthyr Rd', suburb: 'New Farm', rent: 650, date: addDays(-9), time: '10:00', agent: 'McGrath New Farm · Lily', tier: 'basic', notes: '', status: 'completed', km: 3.1, applicants: ['m1'], mateId: 'm1', paid: true,
      checkIn: { time: '09:55', note: 'within 20 m of the property' },
      report: { scores: { exterior: 4, living: 4, kitchen: 3, 'bedroom-1': 4, 'bathroom-1': 4, mould: 5, light: 4, noise: 4, parking: 2, area: 5 }, notes: { parking: 'No off-street parking, street parking only.' }, photos: [{ label: 'Living', area: 'living' }, { label: 'Kitchen', area: 'kitchen' }, { label: 'Bathroom', area: 'bathroom-1' }], summary: 'Quiet street. Parking is the biggest downside.', appLink: 'apply.example.com/3-17-merthyr', submittedAt: '10:31' },
      review: { stars: 5, text: 'The report was so thorough it felt like I was there.' } },
    { id: 'j4', requester: 'Hannah · moving from Seoul', address: '807/31 Musk Ave', suburb: 'Kelvin Grove', rent: 610, date: addDays(1), time: '10:00', agent: 'LJ Hooker Kelvin Grove', tier: 'premium', notes: "I'd like to join on a live video call.", status: 'open', km: 2.1, applicants: [], prefLangs: ['ko'] },
    { id: 'j5', requester: 'Lucas · Sydney', address: '22 Ross St', suburb: 'Paddington', rent: 780, date: addDays(3), time: '12:45', agent: 'Belle Property Paddington', tier: 'standard', notes: 'How steep is the hill, and how many steps to the door?', status: 'open', km: 3.4, applicants: ['m2'] },
    { id: 'j6', requester: 'Mei · Melbourne', address: '14 Park Rd', suburb: 'Milton', rent: 540, date: addDays(2), time: '09:30', agent: 'Ray White Milton', tier: 'basic', notes: '', status: 'open', km: 1.6, applicants: [] },
    { id: 'j7', requester: 'Sora · Gold Coast', address: '6/90 Vulture St', suburb: 'West End', rent: 590, date: addDays(0), time: '15:00', agent: 'Urban Property West End · Josh', tier: 'standard', notes: "I'm getting a dog, so please check the yard fence.", adults: 2, children: 1, status: 'assigned', km: 0.8, applicants: ['m1'], mateId: 'm1', paid: true, propertyType: 'townhouse', bedrooms: 3, bathrooms: 2, parking: 2, priorities: ['pets', 'quiet', 'aircon'] },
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

/** 데모 리포트 체크리스트 (j1: 침실 2·욕실 1 아파트, Standard) */
function demoChecklist(): Checklist {
  const A = (a: string, extra: Partial<Answer> = {}): Answer => ({ a, ...extra });
  const rooms = defaultRooms({ propertyType: 'apartment', bedrooms: 2, bathrooms: 1 });
  const items: Record<string, Answer> = {};
  const put = (room: string, o: Record<string, Answer | string>) =>
    Object.entries(o).forEach(([k, v]) => { items[`${room}.${k}`] = typeof v === 'string' ? A(v) : v; });
  put('living', { floor: 'GOOD', walls: 'GOOD', windows: 'GOOD', light: 'HIGH', aircon: 'YES', mould: 'NONE', size: 'MID', floorType: 'TIMBER', fan: 'YES', screens: 'YES', airflow: 'HIGH', smell: 'NONE', noise: 'MID', clean: 'HIGH' });
  put('kitchen', { cooktop: 'INDUCTION', sink: 'GOOD', pressure: 'MID', leak: 'NONE', storage: 'MID', mould: 'NONE', pests: 'NONE', size: 'MID', bench: 'GOOD', appliances: 'GOOD', oven: 'YES', dishwasher: 'YES', rangehood: 'YES', fridge: 'MID', floor: 'GOOD', clean: 'HIGH' });
  put('bedroom-1', { size: 'HIGH', bed: 'QUEEN', wardrobe: 'YES', aircon: 'YES', light: 'MID', windows: 'GOOD', mould: 'NONE', fan: 'YES', screens: 'YES', floor: 'WORN', walls: 'GOOD', view: 'VIEW_PARTIAL', privacy: 'MID', noise: 'MID', airflow: 'MID', clean: 'HIGH' });
  put('bedroom-2', { size: 'LOW', bed: 'QUEEN', wardrobe: 'YES', aircon: 'NO', light: 'MID', windows: 'GOOD', mould: 'NONE', fan: 'YES', screens: 'YES', floor: 'GOOD', walls: 'WORN', view: 'VIEW_BLOCKED', privacy: 'HIGH', noise: 'LOW', airflow: 'MID', clean: 'HIGH' });
  put('bathroom-1', {
    pressure: 'HIGH', hotWater: 'WORKS', exhaust: 'YES', tiles: 'WORN',
    mould: A('FOUND', { sev: 'check', note: 'Dark patch about 10 cm wide in the ceiling corner above the shower. Agent says it will be treated before move-in.' }),
    leak: 'NONE', size: 'MID', shower: 'SHOWER_SEPARATE', bath: 'NO', vanity: 'GOOD', toilet: 'GOOD', drain: 'WORKS', window: 'NO', smell: 'NONE', clean: 'MID',
  });
  put('laundry', { location: 'LAUNDRY_BATHROOM', washerSpace: 'YES', drying: 'YES', washer: 'NO', dryer: 'NO', tub: 'NO', airflow: 'MID', clean: 'HIGH' });
  put('outdoor', { type: 'OUT_BALCONY', cond: 'GOOD', privacy: 'MID', size: 'MID', light: 'HIGH', noise: 'MID', fence: 'NO', clothesline: 'NO' });
  put('parking', { parkType: 'PARK_UNDERGROUND', spaces: 'S1', entry: 'YES', visitor: 'NO', lift: 'YES', pool: 'YES', gym: 'NO', parcel: 'YES', exterior: 'GOOD', common: 'HIGH' });
  put('property', {
    streetNoise: A('HIGH', { sev: 'caution', note: 'Buses on Grey St are easy to hear with the windows open. Fine with them closed.' }),
    signal: 'HIGH', nbn: 'FTTP', furnished: 'UNFURNISHED', flyscreens: 'FLY_SOME', smell: 'NONE', listing: 'NONE', visitors: 'V6_15',
    transport: A('WALK_5', { note: 'South Brisbane station' }), shops: A('TEXT', { v: 'Woolworths 5 min walk' }), streetParking: 'LOW', construction: 'NONE', smoke: 'YES',
  });
  put('agent', {
    available: A('TEXT', { v: addDays(30) }), deadline: A('TEXT', { v: addDays(4) }), pets: 'PETS_ASK', water: 'WATER_TENANT',
    lease: A('TEXT', { v: '12 months' }), bond: A('TEXT', { v: '4 weeks' }), applyUnseen: 'YES',
  });
  return {
    v: 2, tier: 'standard', rooms, items, priorities: ['mould', 'aircon', 'quiet'],
    request: { status: 'DONE', answer: 'Washer goes in the bathroom (taps and drain are there). The balcony faces north.' },
    pros: 'Bright north-facing living room, induction cooktop, 3 min walk to the station.',
  };
}
