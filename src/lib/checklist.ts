// 방별 체크리스트 리포트 (리포트 v2, 2026-12-11 YC 승인)
//
// * 공간 종류마다 정해진 항목이 있고, Mate는 항목마다 버튼 하나를 누릅니다.
// * 답은 언어와 상관없는 코드(GOOD, DAMAGED, NOT_CHECKED ...)로 저장하고, 화면에서 i18n으로 바꿔 보여줍니다.
// * 핵심(core) 항목은 모든 등급에서 꼭 답해야 하고, 나머지(더 보기)는 Standard·Premium에서 꼭 답합니다.
//   의뢰인이 고른 "꼭 봐 줬으면 하는 것"과 관련된 항목은 등급과 상관없이 꼭 답합니다.
// * 문제 답(손상, 흔적 있음, 작동 안 함, 수압 약함 ...)은 자동으로 "주요 문제점"이 되고, 중요도와 사진이 필요합니다.
// * 예전 리포트(checklist 없음)는 예전 화면 그대로 보여줍니다.
import type { TierId } from './domain';

export const CHECKLIST_VERSION = 2;

/* ---------- 항목 정의 ---------- */
/** date: 달력에서 날짜 고르기. 답은 text처럼 a='TEXT', v='YYYY-MM-DD'로 저장 (2026-12-18 YC) */
export type ItemType = 'cond' | 'issue' | 'has' | 'works' | 'level' | 'choice' | 'text' | 'date';
/** level 항목의 3단계 이름표 종류 */
export type Scale = 'light' | 'noise' | 'pressure' | 'size' | 'signal' | 'clean' | 'airflow' | 'privacy' | 'ease';
export interface ItemDef {
  id: string;
  type: ItemType;
  /** 핵심 항목: 모든 등급에서 꼭 답함 */
  core?: boolean;
  scale?: Scale;
  opts?: string[];
  /** 문제로 표시될 때 사진이 없어도 되는 항목 (냄새, 소리처럼 사진으로 안 보이는 것) */
  noPhoto?: boolean;
  /** "해당 없음" 버튼을 보여줄지 */
  na?: boolean;
  /** Premium 전용 세부 항목 (Basic·Standard에서는 안 보임, Premium에서도 선택) */
  detail?: boolean;
}

/** 'YYYY-MM-DD'인지 (date 항목 값) */
export const isIsoDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** 이 단계가 "문제"인 scale (예: 채광 LOW = 어두움) */
const SCALE_BAD: Partial<Record<Scale, 'LOW' | 'HIGH'>> = {
  light: 'LOW', noise: 'HIGH', pressure: 'LOW', signal: 'LOW', clean: 'LOW', airflow: 'LOW', privacy: 'LOW',
};

const cond = (id: string, core = false, extra: Partial<ItemDef> = {}): ItemDef => ({ id, type: 'cond', core, ...extra });
const issue = (id: string, core = false, extra: Partial<ItemDef> = {}): ItemDef => ({ id, type: 'issue', core, ...extra });
const has = (id: string, core = false): ItemDef => ({ id, type: 'has', core });
const works = (id: string, core = false): ItemDef => ({ id, type: 'works', core, noPhoto: true });
const level = (id: string, scale: Scale, core = false): ItemDef => ({ id, type: 'level', scale, core, noPhoto: true });
const choice = (id: string, opts: string[], core = false): ItemDef => ({ id, type: 'choice', opts, core });
const text = (id: string, core = false): ItemDef => ({ id, type: 'text', core });
const date = (id: string, core = false): ItemDef => ({ id, type: 'date', core });
/** Premium 전용 세부 항목으로 표시 */
const P = (d: ItemDef): ItemDef => ({ ...d, detail: true });

/** 공간 종류 (리포트 v2). property(집 전체·주변)와 agent(중개인 확인)는 모든 리포트에 하나씩 있는 고정 칸 */
export const SECTION_KINDS = ['living', 'kitchen', 'bedroom', 'bathroom', 'toilet', 'study', 'laundry', 'outdoor', 'parking', 'property', 'agent'] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];
/** Mate가 추가·삭제할 수 있는 공간 */
export const ADDABLE: SectionKind[] = ['living', 'kitchen', 'bedroom', 'bathroom', 'toilet', 'study', 'laundry', 'outdoor', 'parking'];
/** 번호가 붙는 공간 (여러 개 가능) */
export const NUMBERED: SectionKind[] = ['bedroom', 'bathroom', 'toilet', 'study', 'living'];
export const FIXED_SECTIONS = ['property', 'agent'] as const;

// 2026-12-11 YC: "너무 많다" → 공간마다 핵심 2~5개 + 추가 2~4개로 줄이고, 뺀 세부 항목은 Premium 전용 선택 항목(P)으로
export const TEMPLATES: Record<SectionKind, ItemDef[]> = {
  living: [
    cond('floor', true), cond('walls', true), level('light', 'light', true), has('aircon', true), issue('mould', true),
    cond('windows'), has('fan'), level('size', 'size'), level('noise', 'noise'),
    P(choice('floorType', ['CARPET', 'TIMBER', 'TILE', 'VINYL', 'OTHER'])), P(level('airflow', 'airflow')), P(issue('smell', false, { noPhoto: true })), P(level('clean', 'clean')),
  ],
  kitchen: [
    choice('cooktop', ['GAS', 'ELECTRIC', 'INDUCTION'], true), level('pressure', 'pressure', true), issue('leak', true), issue('mould', true), issue('pests', true),
    level('storage', 'size'), has('oven'), has('dishwasher'), level('clean', 'clean'),
    P(level('size', 'size')), P(cond('sink')), P(cond('bench')), P(cond('appliances', false, { na: true })), P(has('rangehood')), P(level('fridge', 'size')), P(cond('floor')),
  ],
  bedroom: [
    choice('bed', ['SINGLE', 'DOUBLE', 'QUEEN', 'KING'], true), has('wardrobe', true), has('aircon', true), level('light', 'light', true), issue('mould', true),
    cond('windows'), has('fan'), level('noise', 'noise'), level('clean', 'clean'),
    P(cond('floor')), P(cond('walls')), P(choice('view', ['VIEW_OPEN', 'VIEW_PARTIAL', 'VIEW_BLOCKED'])), P(level('privacy', 'privacy')), P(level('airflow', 'airflow')),
  ],
  bathroom: [
    level('pressure', 'pressure', true), works('hotWater', true), has('exhaust', true), issue('mould', true), issue('leak', true),
    cond('tiles'), works('drain'), level('clean', 'clean'),
    P(level('size', 'size')), P(choice('shower', ['SHOWER_SEPARATE', 'SHOWER_OVER_BATH'])), P(has('bath')), P(cond('vanity')), P(cond('toilet')), P(has('window')), P(issue('smell', false, { noPhoto: true })),
  ],
  toilet: [cond('toilet', true), issue('mould', true), issue('leak', true), has('exhaust'), P(cond('vanity', false, { na: true }))],
  study: [cond('walls', true), level('light', 'light', true), issue('mould', true), has('aircon'), P(cond('floor')), P(cond('windows'))],
  laundry: [
    choice('location', ['LAUNDRY_SEPARATE', 'LAUNDRY_BATHROOM', 'LAUNDRY_KITCHEN', 'LAUNDRY_SHARED', 'LAUNDRY_NONE'], true), has('washerSpace', true),
    has('drying'), has('washer'),
    P(has('dryer')), P(has('tub')), P(level('airflow', 'airflow')), P(level('clean', 'clean')),
  ],
  outdoor: [
    choice('type', ['OUT_BALCONY', 'OUT_YARD', 'OUT_COURTYARD', 'OUT_NONE'], true), cond('cond', true),
    level('privacy', 'privacy'), has('fence'),
    P(level('size', 'size')), P(level('light', 'light')), P(level('noise', 'noise')), P(has('clothesline')),
  ],
  parking: [
    choice('parkType', ['PARK_UNDERGROUND', 'PARK_GARAGE', 'PARK_CARPORT', 'PARK_OUTDOOR', 'PARK_STREET'], true),
    choice('spaces', ['S0', 'S1', 'S2', 'S3'], true), has('entry', true),
    has('visitor'), has('lift'),
    P(has('pool')), P(has('gym')), P(has('parcel')), P(cond('exterior')), P(level('common', 'clean')),
  ],
  property: [
    level('streetNoise', 'noise', true), level('signal', 'signal', true), choice('nbn', ['FTTP', 'FTTC', 'FTTN', 'HFC', 'NBN_WIRELESS', 'NBN_NONE'], true),
    choice('furnished', ['UNFURNISHED', 'PARTLY', 'FURNISHED'], true),
    // 방충망 유무 (2026-12-18 YC)
    choice('flyscreens', ['FLY_ALL', 'FLY_SOME', 'FLY_NONE'], true), issue('smell', true, { noPhoto: true }), choice('visitors', ['V1_5', 'V6_15', 'V16'], true),
    // 대중교통까지 도보: 눌러서 고르기 (2026-12-28 YC). 예전 리포트의 직접 입력 값(a='TEXT')도 그대로 보여요
    choice('transport', ['WALK_5', 'WALK_10', 'WALK_15', 'WALK_20', 'WALK_30', 'WALK_30_PLUS']), issue('listing', false, { noPhoto: true }),
    P(text('shops')), P(level('streetParking', 'ease')), P(issue('construction')), P(has('smoke')),
  ],
  agent: [
    date('available', true),
    date('deadline'), choice('pets', ['PETS_OK', 'PETS_ASK', 'PETS_NO']), text('bond'),
    P(choice('water', ['WATER_TENANT', 'WATER_INCLUDED'])), P(text('lease')), P(has('applyUnseen')),
  ],
};

/** 이 답을 고르면 같은 공간의 나머지 항목은 "해당 없음" (예: 세탁 시설 없음) */
const NONE_ANSWERS: Record<string, string> = { 'laundry.location': 'LAUNDRY_NONE', 'outdoor.type': 'OUT_NONE' };

/* ---------- 답 ---------- */
export type Sev = 'info' | 'caution' | 'check';
export const SEVS: Sev[] = ['check', 'caution', 'info'];
/** 미확인 사유 */
export const WHY = ['TIME', 'ACCESS', 'AGENT', 'PHOTO_LIMIT', 'CANT_TEST', 'OTHER'] as const;
/** 사진 20장이 안 될 때 사유 */
export const PHOTO_REASONS = ['PHOTO_LIMIT', 'TENANT', 'TIME', 'OTHER'] as const;
export const MIN_PHOTOS = 20;
export type ReqStatus = 'DONE' | 'PARTIAL' | 'NOT_CHECKED';

/** a: 답 코드. text 항목은 a='TEXT'이고 값은 v. note: 메모, sev: 문제 중요도, why: 미확인 사유 */
export interface Answer { a: string; v?: string; note?: string; sev?: Sev; why?: string }

/** 리포트에 함께 저장되는 체크리스트 (DB reports.checklist) */
export interface Checklist {
  v: number;
  tier: TierId;
  /** 공간 id 순서 (예: 'living', 'bedroom-1'). property·agent는 항상 있음 */
  rooms: string[];
  /** '<공간 id>.<항목 id>' → 답 (예: 'bathroom-1.mould') */
  items: Record<string, Answer>;
  priorities?: string[];
  /** 의뢰인 요청 메모에 대한 답 */
  request?: { status: ReqStatus; answer: string };
  pros?: string;
  photoReason?: string;
}

export const NOT_CHECKED = 'NOT_CHECKED';
export const NA = 'NA';

/** 항목에서 고를 수 있는 답 (미확인·해당 없음은 따로) */
export function optionsOf(def: ItemDef): string[] {
  switch (def.type) {
    case 'cond': return ['GOOD', 'WORN', 'DAMAGED'];
    case 'issue': return ['NONE', 'FOUND'];
    case 'has': return ['YES', 'NO'];
    case 'works': return ['WORKS', 'NOT_WORKING'];
    case 'level': return ['LOW', 'MID', 'HIGH'];
    case 'choice': return def.opts ?? [];
    case 'text':
    case 'date': return [];
  }
}

/** 문제 답인지 (자동으로 주요 문제점이 됨) */
export function isBad(def: ItemDef, a?: string) {
  if (!a) return false;
  if (def.type === 'cond') return a === 'DAMAGED';
  if (def.type === 'issue') return a === 'FOUND';
  if (def.type === 'works') return a === 'NOT_WORKING';
  if (def.type === 'level') return !!def.scale && SCALE_BAD[def.scale] === a;
  return false;
}
/** "남은 상태 항목 모두 양호"로 채울 수 있는 항목과 그 답 */
export function okAnswer(def: ItemDef): string | undefined {
  if (def.type === 'cond') return 'GOOD';
  if (def.type === 'issue') return 'NONE';
  if (def.type === 'works') return 'WORKS';
  return undefined;
}
/** 문제 답에 사진이 꼭 필요한지 */
export const needsPhoto = (def: ItemDef) => (def.type === 'cond' || def.type === 'issue') && !def.noPhoto;

/* ---------- 공간 ---------- */
export const kindOf = (roomId: string) => roomId.split('-')[0] as SectionKind;
export const roomNo = (roomId: string) => Number(roomId.split('-')[1]) || 0;
export const isSection = (id: string): id is SectionKind => (SECTION_KINDS as readonly string[]).includes(id.split('-')[0]);
export const keyOf = (roomId: string, itemId: string) => `${roomId}.${itemId}`;
export const splitKey = (key: string) => { const i = key.indexOf('.'); return { room: key.slice(0, i), item: key.slice(i + 1) }; };
export const defOf = (roomId: string, itemId: string) => TEMPLATES[kindOf(roomId)]?.find(d => d.id === itemId);

export function sortSections(ids: string[]) {
  return [...ids].sort((a, b) => SECTION_KINDS.indexOf(kindOf(a)) - SECTION_KINDS.indexOf(kindOf(b)) || roomNo(a) - roomNo(b));
}
/** 새로 추가할 공간 id. 예: 침실이 2개면 'bedroom-3' */
export function nextSectionId(rooms: string[], kind: SectionKind) {
  if (!NUMBERED.includes(kind)) return kind;
  const nums = rooms.filter(r => kindOf(r) === kind).map(r => roomNo(r) || 1);
  return `${kind}-${(nums.length ? Math.max(...nums) : 0) + 1}`;
}

/** 매물 유형 (의뢰 등록) */
export const PROPERTY_TYPES = ['apartment', 'unit', 'house', 'townhouse', 'studio', 'other'] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

/** 의뢰 정보(유형·침실·욕실 수)로 처음 보여줄 공간 목록 */
export function defaultRooms(o: { propertyType?: string; bedrooms?: number; bathrooms?: number }) {
  const studio = o.propertyType === 'studio';
  const beds = o.bedrooms ?? (studio ? 0 : 1);
  const baths = Math.max(o.bathrooms ?? 1, 1);
  return [
    'living', 'kitchen',
    ...Array.from({ length: beds }, (_, i) => `bedroom-${i + 1}`),
    ...Array.from({ length: baths }, (_, i) => `bathroom-${i + 1}`),
    'laundry', 'outdoor', 'parking',
  ];
}

/* ---------- 의뢰인이 고르는 "꼭 봐 줬으면 하는 것" ---------- */
export const PRIORITIES = [
  'light', 'aircon', 'fan', 'quiet', 'transport', 'parking', 'pets', 'bigBedroom', 'bigLiving',
  'storage', 'dishwasher', 'mould', 'pressure', 'internet', 'privacy', 'screens', 'balcony',
] as const;
export type Priority = (typeof PRIORITIES)[number];
/** 관련 항목 ('<공간 종류>.<항목 id>') */
export const PRIORITY_ITEMS: Record<Priority, string[]> = {
  light: ['living.light', 'bedroom.light', 'study.light', 'outdoor.light'],
  aircon: ['living.aircon', 'bedroom.aircon', 'study.aircon'],
  fan: ['living.fan', 'bedroom.fan'],
  quiet: ['property.streetNoise', 'living.noise', 'bedroom.noise'],
  transport: ['property.transport'],
  parking: ['parking.parkType', 'parking.spaces', 'parking.visitor', 'property.streetParking'],
  pets: ['agent.pets', 'outdoor.fence'],
  bigBedroom: ['bedroom.bed'],
  bigLiving: ['living.size'],
  storage: ['bedroom.wardrobe', 'kitchen.storage'],
  dishwasher: ['kitchen.dishwasher'],
  mould: ['living.mould', 'kitchen.mould', 'bedroom.mould', 'bathroom.mould', 'toilet.mould', 'study.mould'],
  pressure: ['kitchen.pressure', 'bathroom.pressure'],
  internet: ['property.nbn', 'property.signal'],
  privacy: ['bedroom.privacy', 'outdoor.privacy'],
  screens: ['property.flyscreens', 'living.windows', 'bedroom.windows'],
  balcony: ['outdoor.type', 'outdoor.cond'],
};
export const isPriority = (p: string): p is Priority => (PRIORITIES as readonly string[]).includes(p);
/** 의뢰인 우선 항목과 관련된 '<종류>.<항목>' 집합 */
/** "꼭 봐 줬으면 하는 것"은 Standard·Premium에서만 (2026-12-12 YC) */
export const allowsPriorities = (tier: TierId) => tier !== 'basic';
/** 이 등급에서 유효한 의뢰인 우선 항목 (Basic이면 없음) */
export const prioritiesFor = (tier: TierId, priorities: string[] = []) =>
  allowsPriorities(tier) ? priorities.filter(isPriority) : [];
export function priorityItemSet(priorities: string[] = []) {
  return new Set(priorities.filter(isPriority).flatMap(p => PRIORITY_ITEMS[p]));
}

/* ---------- 필수 여부·진행률·확인율 ---------- */
/** 이 등급에서 보이는 항목 (Premium 전용 세부 항목은 Premium에서만) */
export const isVisible = (def: ItemDef, tier: TierId) => !def.detail || tier === 'premium';
/**
 * 이 공간에서 꼭 답해야 하는 항목
 * Basic: 핵심 · Standard·Premium: 핵심 + 추가. 의뢰인 우선 항목은 등급과 상관없이 필수.
 * Premium 세부 항목은 선택 (영상통화를 하면서 15~20분 안에 다 채우기 어려워서, 2026-12-11)
 */
export function isRequired(kind: SectionKind, def: ItemDef, tier: TierId, prio: Set<string>) {
  if (!isVisible(def, tier)) return false;
  if (prio.has(`${kind}.${def.id}`)) return true;
  return !def.detail && (!!def.core || tier !== 'basic');
}
/** "해당 없음"이 자동으로 적용되는지 (세탁 시설 없음, 야외 공간 없음) */
export function autoNA(roomId: string, def: ItemDef, items: Record<string, Answer>) {
  const kind = kindOf(roomId);
  const firstId = TEMPLATES[kind][0].id;
  const none = NONE_ANSWERS[`${kind}.${firstId}`];
  return !!none && def.id !== firstId && items[keyOf(roomId, firstId)]?.a === none;
}
export const answered = (x?: Answer) => !!x && (x.a !== 'TEXT' || !!x.v?.trim());

export interface SectionStatus { required: number; done: number; missing: string[] }
/** 공간 하나의 필수 항목 진행 상황 */
export function sectionStatus(roomId: string, items: Record<string, Answer>, tier: TierId, prio: Set<string>): SectionStatus {
  const kind = kindOf(roomId);
  const missing: string[] = [];
  let required = 0;
  for (const def of TEMPLATES[kind]) {
    if (!isRequired(kind, def, tier, prio) || autoNA(roomId, def, items)) continue;
    required++;
    if (!answered(items[keyOf(roomId, def.id)])) missing.push(def.id);
  }
  return { required, done: required - missing.length, missing };
}

/** 고객용 확인율: 적용되는 항목(해당 없음 제외) 중 실제 확인한 비율 */
export function checkRate(c: Checklist) {
  const prio = priorityItemSet(prioritiesFor(c.tier, c.priorities));
  let applicable = 0, checked = 0, notChecked = 0, na = 0;
  for (const roomId of allSections(c.rooms)) {
    const kind = kindOf(roomId);
    for (const def of TEMPLATES[kind] ?? []) {
      const x = c.items[keyOf(roomId, def.id)];
      if (autoNA(roomId, def, c.items) || x?.a === NA) { na++; continue; }
      if (!isRequired(kind, def, c.tier, prio) && !answered(x)) continue;
      applicable++;
      if (!answered(x) || x!.a === NOT_CHECKED) notChecked++;
      else checked++;
    }
  }
  return { applicable, checked, notChecked, na, pct: applicable ? Math.round((checked / applicable) * 100) : 0 };
}

export const allSections = (rooms: string[]) => [...rooms, ...FIXED_SECTIONS];

/* ---------- 주요 문제점 ---------- */
export interface Issue { key: string; room: string; def: ItemDef; answer: Answer }
const SEV_ORDER: Record<Sev, number> = { check: 0, caution: 1, info: 2 };
/** 문제 답을 중요도 순으로 (확인 필요 → 주의 → 참고) */
export function issuesOf(items: Record<string, Answer>, rooms: string[]): Issue[] {
  const order = allSections(rooms);
  const out: Issue[] = [];
  for (const [key, answer] of Object.entries(items)) {
    const { room, item } = splitKey(key);
    const def = defOf(room, item);
    if (!def || !order.includes(room) || autoNA(room, def, items) || !isBad(def, answer.a)) continue;
    out.push({ key, room, def, answer });
  }
  return out.sort((a, b) => SEV_ORDER[a.answer.sev ?? 'info'] - SEV_ORDER[b.answer.sev ?? 'info'] || order.indexOf(a.room) - order.indexOf(b.room));
}

/** 추천 사진 (공간 종류별). 찍으면 사진에 공간·촬영 항목 이름이 붙음 */
export const SHOTS: Partial<Record<SectionKind, string[]>> = {
  living: ['overall', 'opposite', 'floor', 'windows'],
  kitchen: ['overall', 'bench', 'sink', 'appliances', 'storage'],
  bedroom: ['overall', 'wardrobe', 'windows', 'floor'],
  bathroom: ['overall', 'shower', 'vanity', 'tiles'],
  toilet: ['overall'],
  study: ['overall'],
  laundry: ['overall'],
  outdoor: ['overall', 'view'],
  parking: ['parking', 'exterior', 'common'],
  property: ['street', 'nbn'],
};
