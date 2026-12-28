// 실서비스 데이터 계층: Supabase 테이블/RPC/서버 함수 호출과 앱 모델(Job, Mate) 변환.
// 화면은 이 파일을 직접 쓰지 않고 store.tsx를 통해서만 씁니다.
import type { SupabaseClient } from '@supabase/supabase-js';

import { Platform } from 'react-native';

import { parseSpoken, type SpokenId } from './domain';
import type { BadgeId, CallApp, CancelReason, Refusal, RefusalKind, CallContact, Credit, Dispute, DisputeCategory, FeeInfo, FeeTierId, Job, Mate, MateReview, Photo, Promos, Report, Status, TierId } from './domain';
import { SUPABASE_KEY, SUPABASE_URL, callFunction, supabase } from './supabase';

export interface Profile { id: string; full_name: string; is_mate: boolean; lang?: string; /** Mate가 할 수 있는 언어 */ mateLangs: SpokenId[]; payouts_enabled: boolean; is_admin?: boolean; suspended?: boolean; /** Mate: 새 의뢰 알림을 이메일로도 받기 (supabase_mate_alerts.sql 실행 뒤 생기는 칸, 없으면 undefined) */ jobEmail?: boolean; /** 5분 동안 안 읽은 채팅 메시지를 메일로 받기 (supabase_chat_unread_email.sql 실행 뒤 생기는 칸) */ chatEmail?: boolean }

const db = (): SupabaseClient => {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
};
const ok = <T>({ data, error }: { data: T; error: unknown }) => {
  if (error) throw error instanceof Error ? error : new Error((error as { message?: string }).message ?? String(error));
  return data;
};
const one = <T>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);
const hhmm = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
/** 리포트 제출 48시간 후 자동 확정 (서버 auto-confirm 함수와 같은 기준) */
export const AUTO_CONFIRM_HOURS = 48;
const autoConfirmOf = (submitted?: string | null) => {
  if (!submitted) return undefined;
  const d = new Date(Date.parse(submitted) + AUTO_CONFIRM_HOURS * 3600e3);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { date, time: hhmm(d.toISOString()) };
};

const COLORS = ['#0F6B5C', '#127F4D', '#9A6300', '#7A3FD1', '#C2410C', '#0E7490'];
const colorFor = (id: string) => COLORS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

interface ProfileRow { id: string; full_name: string; is_mate: boolean; mate_bio: string; mate_langs: string; badges: string[]; rating: number; jobs_done: number; broken_count?: number; last_no_show_at?: string | null }
const toMate = (p: ProfileRow): Mate => ({
  id: p.id,
  name: p.full_name || 'Mate',
  rating: Number(p.rating) || 0,
  done: p.jobs_done,
  langs: parseSpoken(p.mate_langs),
  badges: (p.badges ?? []) as BadgeId[],
  color: colorFor(p.id),
  bio: { en: p.mate_bio, ko: p.mate_bio },
  broken: p.broken_count ?? 0,
  lastNoShowAt: p.last_no_show_at ?? undefined,
});

export async function getProfile(userId: string): Promise<Profile | null> {
  const [p, acct] = await Promise.all([
    db().from('profiles').select('*').eq('id', userId).maybeSingle(),
    db().from('mate_payout_accounts').select('payouts_enabled').eq('mate_id', userId).maybeSingle(),
  ]);
  const row = ok(p) as (Omit<Profile, 'payouts_enabled' | 'mateLangs'> & { mate_langs?: string }) | null;
  // lang 열은 채팅·푸시 SQL을 실행한 뒤에 생깁니다. 없어도 동작하도록 select('*')로 읽습니다.
  return row && { id: row.id, full_name: row.full_name, is_mate: row.is_mate, lang: row.lang, mateLangs: parseSpoken(row.mate_langs), is_admin: !!row.is_admin, suspended: !!row.suspended, jobEmail: (row as { job_email?: boolean }).job_email, chatEmail: (row as { chat_email?: boolean }).chat_email, payouts_enabled: !!(ok(acct) as { payouts_enabled: boolean } | null)?.payouts_enabled };
}

/** 내가 볼 수 있는 의뢰 전체 + 관련 Mate 프로필 (권한은 DB의 RLS가 걸러줌) */
export async function loadAll(userId: string): Promise<{ jobs: Job[]; mates: Record<string, Mate>; feeInfo: FeeInfo | null }> {
  const rows = ok(await db().from('jobs')
    .select('*, requester:profiles!jobs_requester_id_fkey(full_name), applications(*), reports(*), reviews(stars, body)')
    .order('created_at', { ascending: false })
    .limit(200)) as any[];

  // 사진은 비공개 버킷이라 1시간짜리 서명 URL로 바꿔서 보여줍니다.
  const paths = rows.flatMap(r => ((one(r.reports) as any)?.photos ?? []).map((p: { path?: string }) => p.path).filter(Boolean));
  const signed: Record<string, string> = {};
  if (paths.length) {
    const res = ok(await db().storage.from('report-photos').createSignedUrls(paths, 3600)) as { path: string | null; signedUrl: string }[];
    res.forEach(s => { if (s.path) signed[s.path] = s.signedUrl; });
  }
  // 리포트 워크스루 영상 (영상 SQL 실행 전이면 video_path 열이 없어서 건너뜀)
  const videoPaths = rows.map(r => (one(r.reports) as any)?.video_path).filter((x): x is string => !!x);
  const videoSigned: Record<string, string> = {};
  if (videoPaths.length) {
    const res = await db().storage.from(VIDEO_BUCKET).createSignedUrls(videoPaths, 3 * 3600);
    if (!res.error) (res.data as { path: string | null; signedUrl: string }[]).forEach(s => { if (s.path) videoSigned[s.path] = s.signedUrl; });
  }
  // Premium 영상통화 연락처 (RLS: 의뢰인 본인, 점검 전·중인 담당 Mate만). 표가 없으면 건너뜀
  const calls: Record<string, CallContact> = {};
  const cc = await db().from('call_contacts').select('job_id, app, handle');
  if (!cc.error) (cc.data as { job_id: string; app: CallApp; handle: string }[]).forEach(c => { calls[c.job_id] = { app: c.app, handle: c.handle }; });

  // 인스펙션 대리 확인서 서명 (RLS: 의뢰인 본인, 결제 뒤 담당 Mate만). 확인서 SQL 실행 전이면 표가 없어서 건너뜀
  const auths: Record<string, { name: string; signedAt: string; version?: string }> = {};
  const au = await db().from('job_authorities').select('job_id, signed_name, signed_at, wording_version');
  if (!au.error) (au.data as { job_id: string; signed_name: string; signed_at: string; wording_version: string }[])
    .forEach(a => { auths[a.job_id] = { name: a.signed_name, signedAt: a.signed_at, version: a.wording_version }; });

  // 24시간 안 취소 보상 (Mate 본인 것만). 함수가 없으면 건너뜀 (supabase_mate_cancel_payouts.sql)
  const lateComps: Record<string, { amount: number; paid: boolean }> = {};
  const lc = await db().rpc('my_cancel_payouts');
  if (!lc.error) ((lc.data as { job_id: string; payout_cents: number; status: string }[]) ?? [])
    .forEach(r => { lateComps[r.job_id] = { amount: r.payout_cents / 100, paid: r.status === 'released' }; });

  // Mate 등급 수수료 (본인 것만). 함수가 없으면 건너뜀 (supabase_mate_fee_tiers.sql) → 모두 20%
  let feeInfo: FeeInfo | null = null;
  const jobRates: Record<string, number> = {};
  const fi = await db().rpc('my_fee_info');
  if (!fi.error && fi.data) {
    const d = fi.data as { tier: FeeTierId; rate: number; done: number; rating: number; no_show_until: string | null; jobs: Record<string, number> };
    feeInfo = { tier: d.tier, rate: Number(d.rate), done: d.done ?? 0, rating: Number(d.rating) || 0, noShowUntil: d.no_show_until ?? undefined };
    Object.entries(d.jobs ?? {}).forEach(([id, r]) => { jobRates[id] = Number(r); });
  }

  // 중개인 거부 신고 (RLS: 의뢰인·담당 Mate). 표가 없으면 건너뜀
  const refusals: Record<string, Refusal> = {};
  const rf = await db().from('agent_refusals').select('job_id, kind, status, agent_name, agency, reason, created_at, refund_cents, mate_cents, admin_note, comp_status');
  if (!rf.error) (rf.data as any[]).forEach(r => {
    refusals[r.job_id] = { kind: r.kind, status: r.status, agentName: r.agent_name, agency: r.agency, reason: r.reason, at: r.created_at,
      refundCents: r.refund_cents ?? undefined, mateCents: r.mate_cents ?? undefined, adminNote: r.admin_note || undefined, compStatus: r.comp_status ?? undefined };
  });

  // 문제 제기 (RLS: 의뢰인 본인·담당 Mate). 표가 없으면 건너뜀
  // 보완 단계 열(fix_*)은 supabase_disputes_v2.sql 실행 뒤에 생겨서 '*'로 읽어요.
  const disputes: Record<string, Dispute> = {};
  const dq = await db().from('disputes').select('*');
  if (!dq.error) {
    const rowsD = dq.data as any[];
    const fixPaths = rowsD.flatMap(d => ((d.fix_photos ?? []) as { path?: string }[]).map(p => p.path).filter((x): x is string => !!x));
    const fixSigned: Record<string, string> = {};
    if (fixPaths.length) {
      const res = await db().storage.from('report-photos').createSignedUrls(fixPaths, 3600);
      if (!res.error) (res.data as { path: string | null; signedUrl: string }[]).forEach(x => { if (x.path) fixSigned[x.path] = x.signedUrl; });
    }
    rowsD.forEach(d => {
      disputes[d.job_id] = {
        category: d.category as DisputeCategory, details: d.details, status: d.status, at: d.created_at, adminNote: d.admin_note || undefined,
        fixRequest: d.fix_request || undefined, fixDueAt: d.fix_due_at ?? undefined, fixNote: d.fix_note || undefined,
        fixPhotos: ((d.fix_photos ?? []) as { path?: string }[]).map(p => (p.path ? fixSigned[p.path] : undefined)).filter((x): x is string => !!x),
        fixAt: d.fix_submitted_at ?? undefined, refundPct: d.refund_pct ?? undefined, refundCents: d.refund_cents ?? undefined,
      };
    });
  }

  // 의뢰인이 올린 집 사진 (photo_path 열은 supabase_property_photos.sql 실행 뒤에 생겨요)
  const housePaths = rows.map(r => r.photo_path).filter((x): x is string => !!x);
  const houseSigned: Record<string, string> = {};
  if (housePaths.length) {
    const res = await db().storage.from(HOUSE_BUCKET).createSignedUrls(housePaths, 3600);
    if (!res.error) (res.data as { path: string | null; signedUrl: string }[]).forEach(s => { if (s.path) houseSigned[s.path] = s.signedUrl; });
  }

  const jobs: Job[] = rows.map(r => {
    const rep = one(r.reports) as any;
    const rev = one(r.reviews) as any;
    const report: Report | undefined = rep && {
      scores: rep.scores,
      notes: rep.notes ?? {},
      photos: (rep.photos ?? []).map((p: { path?: string; label: string; area?: string; shot?: string; item?: string; at?: string }): Photo =>
        ({ label: p.label, area: p.area, shot: p.shot, item: p.item, at: p.at, uri: p.path ? signed[p.path] : undefined })),
      summary: rep.summary,
      appLink: rep.app_link,
      submittedAt: hhmm(rep.submitted_at),
      autoConfirm: autoConfirmOf(rep.submitted_at),
      video: rep.video_path ? { uri: videoSigned[rep.video_path], seconds: rep.video_seconds ?? undefined } : undefined,
      checklist: rep.checklist ?? undefined,
    };
    return {
      id: r.id,
      mine: r.requester_id === userId,
      requester: one(r.requester as { full_name: string } | null)?.full_name ?? '',
      address: r.address,
      suburb: r.suburb,
      postcode: r.postcode ?? undefined,
      rent: r.rent,
      date: r.inspect_date,
      time: r.inspect_time,
      agent: r.agent,
      tier: r.tier as TierId,
      notes: r.notes,
      url: r.listing_url ?? undefined,
      photo: (r.photo_path && houseSigned[r.photo_path]) || r.photo_url || undefined,
      status: r.status as Status,
      applicants: (r.applications ?? []).map((a: { mate_id: string }) => a.mate_id),
      reconfirm: reconfirmOf(r.applications),
      resched: r.resched_state && r.resched_date ? { date: r.resched_date, time: r.resched_time, state: r.resched_state, at: r.resched_at ?? undefined } : undefined,
      mateId: r.mate_id ?? undefined,
      paid: r.paid,
      checkIn: r.checkin_at ? { time: hhmm(r.checkin_at), note: r.checkin_note ?? '', distanceM: r.checkin_distance_m ?? null } : undefined,
      report,
      review: rev ? { stars: rev.stars, text: rev.body } : undefined,
      completedAt: r.completed_at ?? undefined,
      lat: r.lat ?? undefined,
      lng: r.lng ?? undefined,
      callContact: calls[r.id],
      authority: auths[r.id],
      refusal: refusals[r.id],
      propertyType: r.property_type ?? undefined,
      bedrooms: r.bedrooms ?? undefined,
      bathrooms: r.bathrooms ?? undefined,
      parking: r.parking ?? undefined,
      priorities: r.priorities ?? undefined,
      prefLangs: r.pref_lang ? parseSpoken(r.pref_lang) : undefined,
      adults: r.adults ?? undefined,
      children: r.children ?? undefined,
      editedAt: r.edited_at ?? undefined,
      cancelReason: r.cancel_reason ?? undefined,
      lateComp: lateComps[r.id],
      dispute: disputes[r.id],
      surcharge: r.surcharge_cents ? r.surcharge_cents / 100 : undefined,
      boost: r.boost_cents ? r.boost_cents / 100 : undefined,
      createdAt: r.created_at ?? undefined,
      boostedAt: r.boosted_at ?? undefined,
      feeRate: jobRates[r.id],
    };
  });

  // 상대방이 보낸 최신 메시지 시각 (새 메시지 표시용). 채팅 SQL 실행 전이면 표가 없어서 건너뜁니다.
  const lastMsg: Record<string, string> = {};
  const msgs = await db().from('messages').select('job_id, created_at').neq('sender_id', userId)
    .order('created_at', { ascending: false }).limit(500);
  if (!msgs.error) (msgs.data as { job_id: string; created_at: string }[]).forEach(m => { lastMsg[m.job_id] ??= m.created_at; });
  jobs.forEach(j => { j.lastMessageAt = lastMsg[j.id]; });
  // 서버에 저장된 읽음 시각 (다른 기기에서 읽은 것 포함). 안 읽은 메시지 메일 SQL 실행 전이면 표가 없어서 건너뜁니다.
  const cr = await db().from('chat_reads').select('job_id, read_at').eq('user_id', userId);
  if (!cr.error) {
    const readAt: Record<string, string> = {};
    (cr.data as { job_id: string; read_at: string | null }[]).forEach(r => { if (r.read_at) readAt[r.job_id] = r.read_at; });
    jobs.forEach(j => { j.readAt = readAt[j.id]; });
  }

  const ids = [...new Set([userId, ...jobs.flatMap(j => [...j.applicants, ...(j.mateId ? [j.mateId] : [])])])];
  const profs = ok(await db().from('profiles').select('*').in('id', ids)) as ProfileRow[];
  const mates: Record<string, Mate> = {};
  profs.forEach(p => { mates[p.id] = toMate(p); });
  return { jobs, mates, feeInfo };
}

/** photo: 매물 링크에서 가져온 사진 주소(https), photoUri: 의뢰인이 고른 사진(기기 안 파일). 둘 다 있으면 고른 사진 우선 */
export interface NewJobInput {
  address: string; suburb: string; /** 목록에서 고른 Suburb의 우편번호 */ postcode?: string; rent: number; date: string; time: string; agent: string; tier: TierId; notes: string; url?: string; photo?: string; photoUri?: string;
  /** 리포트 v2: 매물 유형·방 개수·"꼭 봐 줬으면 하는 것" (supabase_report_checklist.sql 실행 뒤 저장됨) */
  propertyType?: string; bedrooms?: number; bathrooms?: number; parking?: number; priorities?: string[];
  /** 원하는 Mate 언어, 여러 개 가능 (supabase_request_edit.sql 실행 전에는 한 개만 저장돼요) */
  prefLangs?: SpokenId[];
  /** 거주 인원 (선택, 0 = 입력 안 함). supabase_request_edit.sql 실행 뒤 저장됨 */
  adults?: number; children?: number;
  /** 인스펙션 대리 확인서에 적을 의뢰인 이름 (등록 뒤 sign_job_authority로 저장) */
  authorityName?: string;
}

/** 의뢰 수정. 결제 전(open)에는 모두, 결제 뒤(assigned)에는 주소·서비스·침실 수를 뺀 나머지만 고칠 수 있어요(서버가 확인). */
/** 지원자 중 다시 확인 안 한 Mate (supabase_edit_reconfirm.sql 전에는 항상 없음) */
function reconfirmOf(apps: { mate_id: string; reconfirm?: string[] | null }[] | null | undefined) {
  const out: Record<string, string[]> = {};
  for (const a of apps ?? []) if (a.reconfirm?.length) out[a.mate_id] = a.reconfirm;
  return Object.keys(out).length ? out : undefined;
}

export type JobEdit = Partial<Omit<NewJobInput, 'url' | 'photo' | 'photoUri'>>;

/** 서버 함수 update_job 호출. 바뀐 것을 담당 Mate(또는 지원한 Mate)에게 알려요 */
export async function updateJob(jobId: string, e: JobEdit) {
  const p: Record<string, unknown> = {};
  if (e.address !== undefined) p.address = e.address;
  if (e.suburb !== undefined) p.suburb = e.suburb;
  if (e.rent !== undefined) p.rent = e.rent;
  if (e.date !== undefined) p.inspect_date = e.date;
  if (e.time !== undefined) p.inspect_time = e.time;
  if (e.agent !== undefined) p.agent = e.agent;
  if (e.tier !== undefined) p.tier = e.tier;
  if (e.notes !== undefined) p.notes = e.notes;
  if (e.propertyType !== undefined) p.property_type = e.propertyType;
  if (e.bedrooms !== undefined) p.bedrooms = e.bedrooms;
  if (e.bathrooms !== undefined) p.bathrooms = e.bathrooms;
  if (e.parking !== undefined) p.parking = e.parking;
  if (e.priorities !== undefined) p.priorities = e.priorities;
  if (e.prefLangs !== undefined) p.pref_lang = e.prefLangs.join(',');
  if (e.adults !== undefined) p.adults = e.adults;
  if (e.children !== undefined) p.children = e.children;
  ok(await db().rpc('update_job', { p_job: jobId, p }));
  // 우편번호는 따로 저장 (supabase_suburb_postcode.sql). SQL 전이면 건너뛰어요
  if (e.postcode !== undefined) {
    const r = await db().rpc('set_job_postcode', { p_job: jobId, p_postcode: e.postcode || null });
    if (r.error && !/set_job_postcode|schema cache|function/i.test(r.error.message)) throw r.error;
  }
}

const HOUSE_BUCKET = 'property-photos';

export async function createJob(j: NewJobInput, userId: string): Promise<string> {
  const base = {
    address: j.address, suburb: j.suburb, rent: j.rent, inspect_date: j.date, inspect_time: j.time,
    agent: j.agent, tier: j.tier, notes: j.notes, listing_url: j.url || null,
  };
  const photo: { photo_url?: string; photo_path?: string } = {};
  try {
    if (j.photoUri) photo.photo_path = await uploadHousePhoto(j.photoUri, userId);
    else if (j.photo && /^https:\/\/\S+$/i.test(j.photo)) photo.photo_url = j.photo;
  } catch (e) {
    console.warn('house photo upload failed', e); // 사진이 안 올라가도 의뢰는 등록
  }
  const facts = j.propertyType ? {
    property_type: j.propertyType, bedrooms: j.bedrooms ?? null, bathrooms: j.bathrooms ?? null, parking: j.parking ?? null, priorities: j.priorities ?? [],
  } : {};
  const langs = j.prefLangs ?? [];
  const pref = langs.length ? { pref_lang: langs.join(',') } : {};
  const people = j.adults || j.children ? { adults: j.adults || null, children: j.children || null } : {};
  let res = await db().from('jobs').insert({ ...base, ...(j.postcode ? { postcode: j.postcode } : {}), ...photo, ...facts, ...pref, ...people }).select('id').single();
  // 우편번호 SQL(supabase_suburb_postcode.sql)을 아직 실행하지 않았으면 우편번호 없이 등록
  if (res.error && j.postcode && /postcode|schema cache/i.test(res.error.message)) {
    res = await db().from('jobs').insert({ ...base, ...photo, ...facts, ...pref, ...people }).select('id').single();
  }
  // 의뢰 수정 SQL을 아직 실행하지 않았으면(거주 인원 열이 없음) 인원 없이 등록
  if (res.error && Object.keys(people).length && /adults|children|schema cache/i.test(res.error.message)) {
    res = await db().from('jobs').insert({ ...base, ...photo, ...facts, ...pref }).select('id').single();
  }
  // 언어를 여러 개 골랐는데 SQL 실행 전이라 한 개만 받으면 첫 번째만, 언어 SQL도 없으면 언어 없이 등록
  if (res.error && langs.length > 1 && /pref_lang/i.test(res.error.message)) {
    res = await db().from('jobs').insert({ ...base, ...photo, ...facts, pref_lang: langs[0] }).select('id').single();
  }
  if (res.error && langs.length && /pref_lang|schema cache/i.test(res.error.message)) {
    res = await db().from('jobs').insert({ ...base, ...photo, ...facts }).select('id').single();
  }
  // 체크리스트 SQL을 아직 실행하지 않았으면(열이 없음) 매물 정보 없이 등록
  if (res.error && Object.keys(facts).length && /property_type|bedrooms|bathrooms|parking|priorities|schema cache/i.test(res.error.message)) {
    res = await db().from('jobs').insert({ ...base, ...photo }).select('id').single();
  }
  // 사진 SQL을 아직 실행하지 않았으면(열이 없음) 사진 없이 등록
  if (res.error && Object.keys(photo).length && /photo_(url|path)|schema cache/i.test(res.error.message)) {
    res = await db().from('jobs').insert(base).select('id').single();
  }
  const id = (ok(res) as { id: string }).id;
  // 대리 확인서 서명. 실패해도(확인서 SQL 실행 전 등) 의뢰는 등록되고, 의뢰 화면에서 다시 서명할 수 있어요
  if (j.authorityName?.trim()) {
    const s = await db().rpc('sign_job_authority', { p_job: id, p_name: j.authorityName.trim() });
    if (s.error) console.warn('authority sign failed', s.error.message);
  }
  return id;
}

/** Mate: 중개인이 입장·촬영을 거부했다고 신고 (체크인 뒤) */
export const reportRefusal = (jobId: string, kind: RefusalKind, agentName: string, agency: string, reason: string) =>
  rpc('report_agent_refusal', { p_job: jobId, p_kind: kind, p_agent_name: agentName, p_agency: agency, p_reason: reason });

/** 관리자: 중개인 거부 신고 목록 (주의 표시용 숫자 포함) */
export interface AdminRefusal {
  jobId: string; kind: RefusalKind; status: 'pending' | 'approved' | 'rejected'; agentName: string; agency: string; reason: string; at: string; resolvedAt: string | null;
  agentConfirmed: boolean; adminNote: string; refundCents: number | null; mateCents: number | null; compStatus: 'none' | 'pending' | 'paid' | 'failed'; compError: string | null;
  address: string; date: string; time: string; listingAgent: string; tier: string; priceCents: number; jobStatus: string;
  requesterName: string; requesterEmail: string; mateName: string; mateEmail: string;
  checkinAt: string | null; checkinDistanceM: number | null; payStatus: string | null; coupon: string | null; paidCents: number | null;
  clientEntry90: number; mateEntry90: number; pairJobs: number; clientRefusals: number; mateRefusals: number;
}
export async function adminRefusals(): Promise<AdminRefusal[]> {
  const rows = (ok(await db().rpc('admin_agent_refusals', { p_limit: 300 })) as any[]) ?? [];
  return rows.map(r => ({
    jobId: r.job_id, kind: r.kind, status: r.status, agentName: r.agent_name, agency: r.agency, reason: r.reason, at: r.created_at, resolvedAt: r.resolved_at,
    agentConfirmed: !!r.agent_confirmed, adminNote: r.admin_note ?? '', refundCents: r.refund_cents, mateCents: r.mate_cents, compStatus: r.comp_status, compError: r.comp_error,
    address: r.address, date: r.inspect_date, time: r.inspect_time, listingAgent: r.listing_agent ?? '', tier: r.tier, priceCents: r.price_cents, jobStatus: r.job_status,
    requesterName: r.requester_name ?? '', requesterEmail: r.requester_email ?? '', mateName: r.mate_name ?? '', mateEmail: r.mate_email ?? '',
    checkinAt: r.checkin_at, checkinDistanceM: r.checkin_distance_m, payStatus: r.pay_status, coupon: r.coupon, paidCents: r.paid_cents,
    clientEntry90: r.client_entry_90d ?? 0, mateEntry90: r.mate_entry_90d ?? 0, pairJobs: r.pair_jobs ?? 0, clientRefusals: r.client_refusals ?? 0, mateRefusals: r.mate_refusals ?? 0,
  }));
}
export const resolveRefusal = (jobId: string, action: 'approve' | 'reject' | 'retry_payout', note: string, agentConfirmed: boolean) =>
  callFunction<{ status: string; comp_status?: string }>('resolve-refusal', { job_id: jobId, action, note, agent_confirmed: agentConfirmed });

/** 인스펙션 대리 확인서 서명 (의뢰인 본인, Mate 점검 전) */
export const signAuthority = (jobId: string, name: string) => rpc('sign_job_authority', { p_job: jobId, p_name: name });

async function uploadHousePhoto(uri: string, userId: string) {
  const res = await fetch(uri);
  const blob = await res.arrayBuffer();
  const type = res.headers.get('content-type');
  const contentType = type?.startsWith('image/') ? type : 'image/jpeg';
  const ext = contentType.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  ok(await db().storage.from(HOUSE_BUCKET).upload(path, blob, { contentType, upsert: false }));
  return path;
}

export async function apply(jobId: string, userId: string) {
  ok(await db().from('applications').insert({ job_id: jobId, mate_id: userId }));
}

export const rpc = async (fn: string, args: Record<string, unknown>) => { ok(await db().rpc(fn, args)); };

const VIDEO_BUCKET = 'report-videos';

/** 사진·영상을 Storage에 올리고 리포트 제출. onProgress: 영상 업로드 진행률 0~1 */
export async function submitReport(jobId: string, r: Omit<Report, 'submittedAt'>, onProgress?: (p: number) => void) {
  // area: 사진이 속한 공간 (예: 'bedroom-2'). DB의 photos jsonb에 그대로 저장됩니다.
  type Saved = { path?: string; label: string; area?: string; shot?: string; item?: string; at?: string };
  const photos: Saved[] = [];
  const meta = (p: Photo): Omit<Saved, 'path'> => ({ label: p.label, area: p.area, ...(p.shot ? { shot: p.shot } : {}), ...(p.item ? { item: p.item } : {}), ...(p.at ? { at: p.at } : {}) });
  for (const [i, p] of r.photos.entries()) {
    if (!p.uri) { photos.push(meta(p)); continue; }
    const blob = await (await fetch(p.uri)).arrayBuffer();
    const path = `${jobId}/${Date.now()}-${i}.jpg`;
    ok(await db().storage.from('report-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
    photos.push({ path, ...meta(p) });
  }
  let video: { path: string; seconds: number } | undefined;
  if (r.video?.uri) {
    const type = r.video.mimeType?.startsWith('video/') ? r.video.mimeType : 'video/mp4';
    const ext = type === 'video/quicktime' ? 'mov' : (type.split('/')[1] || 'mp4').replace('x-m4v', 'm4v');
    const path = `${jobId}/walkthrough-${Date.now()}.${ext}`;
    await uploadWithProgress(VIDEO_BUCKET, path, r.video.uri, type, onProgress);
    video = { path, seconds: Math.round(r.video.seconds ?? 0) };
  }
  // 영상이 없으면 예전 함수 형태 그대로 호출 (영상 SQL 실행 전에도 동작)
  await rpc('submit_report', {
    p_job: jobId, p_scores: r.scores, p_notes: r.notes, p_photos: photos, p_summary: r.summary, p_app_link: r.appLink,
    ...(video ? { p_video: video } : {}),
    // 리포트 v2 체크리스트 (supabase_report_checklist.sql 필요)
    ...(r.checklist ? { p_checklist: r.checklist, p_video: video ?? null } : {}),
  });
}

/*
 * 큰 파일(영상)을 진행률과 함께 Storage에 올립니다. supabase-js의 upload는 진행률을 주지 않아
 * Storage REST API에 XMLHttpRequest로 직접 보냅니다. 휴대폰은 파일을 메모리에 다 읽지 않고 그대로 보냅니다.
 */
async function uploadWithProgress(bucket: string, path: string, uri: string, type: string, onProgress?: (p: number) => void) {
  const { data } = await db().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Not signed in');
  const form = new FormData();
  form.append('cacheControl', '3600');
  const name = path.split('/').pop()!;
  if (Platform.OS === 'web') form.append('', await (await fetch(uri)).blob(), name);
  else form.append('', { uri, name, type } as unknown as Blob);

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', SUPABASE_KEY);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = e => { if (e.lengthComputable && e.total) onProgress?.(e.loaded / e.total); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { onProgress?.(1); resolve(); return; }
      let msg = `HTTP ${xhr.status}`;
      try { const j = JSON.parse(xhr.responseText); msg = j.message || j.error || msg; } catch {}
      reject(new Error(/maximum allowed size|too large|413/i.test(msg + xhr.status) ? 'VIDEO_TOO_LARGE' : msg));
    };
    xhr.onerror = () => reject(new Error('VIDEO_NETWORK'));
    xhr.send(form);
  });
}

/** Premium: 의뢰인이 영상통화 받을 앱과 번호/이메일 저장 */
export const setCallContact = (jobId: string, c: CallContact) =>
  rpc('set_call_contact', { p_job: jobId, p_app: c.app, p_handle: c.handle });

/** useCredit: 묶음권 쿠폰 + 추가 요금·부스트만 카드 결제 */
export const createCheckout = (jobId: string, mateId: string, returnUrl: string, useCredit = false) =>
  callFunction<{ url: string }>('create-checkout', { job_id: jobId, mate_id: mateId, return_url: returnUrl, ...(useCredit ? { use_credit: true } : {}) });

/* ---------- 할인: 3회 묶음권 · 신규 쿠폰 ---------- */
/** 할인 SQL을 아직 실행하지 않았으면 할인 없음으로 답합니다. */
export async function loadPromos(): Promise<Promos> {
  const [w, c] = await Promise.all([
    db().rpc('welcome_eligible'),
    db().from('credits').select('id, tier, expires_at').eq('status', 'available')
      .gt('expires_at', new Date().toISOString()).order('expires_at'),
  ]);
  return {
    welcome: !w.error && w.data === true,
    credits: c.error ? [] : (c.data as { id: string; tier: string; expires_at: string }[])
      .map((r): Credit => ({ id: r.id, tier: r.tier as TierId, expiresAt: r.expires_at })),
  };
}

export const buyBundle = (tier: TierId, returnUrl: string) =>
  callFunction<{ url: string }>('buy-bundle', { tier, return_url: returnUrl });

export const bookWithCredit = (jobId: string, mateId: string) => rpc('book_with_credit', { p_job: jobId, p_mate: mateId });

/** 부스트: cents = 올린 뒤 합계 (1000 또는 2000) */
export const boostJob = (jobId: string, cents: number) => rpc('boost_job', { p_job: jobId, p_cents: cents });

/** 예약 뒤 취소: client(의뢰인) / mate(담당 Mate) / no_show(의뢰인이 노쇼 신고) */
export const cancelBooking = (jobId: string, kind: 'client' | 'mate' | 'no_show' | 'reschedule', why?: string, note?: string) =>
  callFunction<{ status: 'cancelled'; reason: CancelReason; refund_cents: number; mate_cents: number }>('cancel-booking', { job_id: jobId, kind, why: why ?? null, note: note ?? null });

/** Mate: 의뢰가 바뀐 뒤 그래도 할 수 있는지 (false = 지원 취소) */
export const reconfirmApplication = (jobId: string, ok: boolean) => rpc('reconfirm_application', { p_job: jobId, p_ok: ok });
/** 담당 Mate: 결제 뒤 일정 변경 요청에 답하기 */
export const replyReschedule = (jobId: string, ok: boolean) => rpc('reply_reschedule', { p_job: jobId, p_ok: ok });
/** 의뢰인: 일정 변경 요청 거두기 / 원래 일정으로 진행 */
export const clearReschedule = (jobId: string) => rpc('clear_reschedule', { p_job: jobId });

export const releasePayment = (jobId: string) =>
  callFunction<{ status: 'released' | 'release_pending' }>('release-payment', { job_id: jobId });

export interface CheckInPosition { lat: number; lng: number; accuracy: number | null; mocked?: boolean }
/** GPS 체크인: 서버가 매물까지 거리를 확인하고 체크인 처리 */
export const checkIn = (jobId: string, p: CheckInPosition) =>
  callFunction<{ distance_m: number | null; precision: string }>('check-in', { job_id: jobId, ...p });

export const mateOnboarding = (returnUrl: string, checkOnly = false) =>
  callFunction<{ ready: boolean; url?: string }>('mate-onboarding', { return_url: returnUrl, check_only: checkOnly });

/** 의뢰·지원 변경을 실시간으로 받아 onChange 호출. 해제 함수를 돌려줍니다. */
export function subscribe(onChange: () => void) {
  const ch = db().channel('inspecmate-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'jobs' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'applications' }, onChange)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, onChange)
    .subscribe();
  // Premium 영상통화 연락처: 영상 SQL 실행 전이면 표가 없으므로 따로 구독해서 위 채널에 영향이 없게 합니다.
  const calls = db().channel('inspecmate-calls')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'call_contacts' }, onChange)
    .subscribe();
  // 대리 확인서 서명도 따로 (확인서 SQL 실행 전이면 표가 없음)
  const auths = db().channel('inspecmate-authorities')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'job_authorities' }, onChange)
    .subscribe();
  const refusalCh = db().channel('inspecmate-refusals')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'agent_refusals' }, onChange)
    .subscribe();
  return () => { db().removeChannel(ch); db().removeChannel(calls); db().removeChannel(auths); db().removeChannel(refusalCh); };
}

/** 앱 안 알림: 나에게 온 알림(새 의뢰·채팅·배정 등)이 생기면 바로 받기. 웹·Expo Go처럼 푸시가 안 되는 곳에서도 앱을 열어 두면 보여요 */
export interface AppAlert { id: string; kind: string; title: string; body: string; url: string }
export function subscribeAlerts(userId: string, onAlert: (a: AppAlert) => void) {
  const ch = db().channel(`alerts-${userId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
      p => { const r = p.new as AppAlert; onAlert({ id: r.id, kind: r.kind, title: r.title, body: r.body, url: r.url }); })
    .subscribe();
  return () => { db().removeChannel(ch); };
}

/** Mate: 새 의뢰 이메일 알림 켜기/끄기 */
/** Mate가 받은 최근 리뷰 (글이 있는 것만, 최신 5개). 의뢰인 이름은 안 보여요 */
export async function loadMateReviews(mateId: string): Promise<MateReview[]> {
  const rows = ok(await db().from('reviews').select('stars, body, created_at').eq('mate_id', mateId).neq('body', '')
    .order('created_at', { ascending: false }).limit(5)) as { stars: number; body: string; created_at: string }[];
  return rows.map(r => ({ stars: r.stars, text: r.body, at: r.created_at.slice(0, 10) }));
}

export async function saveJobEmail(userId: string, on: boolean) {
  ok(await db().from('profiles').update({ job_email: on }).eq('id', userId));
}

/** 안 읽은 채팅 메시지 메일 켜기/끄기 (의뢰인·Mate 모두) */
export async function saveChatEmail(userId: string, on: boolean) {
  ok(await db().from('profiles').update({ chat_email: on }).eq('id', userId));
}

/** 채팅을 읽었다고 서버에 알려요 (5분 안 읽은 메시지 메일을 안 보내게). SQL 실행 전이면 조용히 무시 */
export async function markChatReadServer(jobId: string) {
  await db().rpc('mark_chat_read', { p_job: jobId });
}

/** Mate가 할 수 있는 언어 저장 (예: 'en,ko') */
export async function saveMateLangs(userId: string, langs: SpokenId[]) {
  ok(await db().from('profiles').update({ mate_langs: langs.join(',') }).eq('id', userId));
}

/** 알림 언어 저장. 채팅·푸시 SQL 실행 전이면 열이 없어 실패하지만 무시합니다. */
export async function saveLang(userId: string, lang: string) {
  await db().from('profiles').update({ lang }).eq('id', userId);
}

/* ---------- 푸시 토큰 ---------- */
export const registerPushToken = (token: string, platform: string) => rpc('register_push_token', { p_token: token, p_platform: platform });
/** 계정 삭제 (서버에서 개인정보를 지우고 로그인 막기) */
export const deleteAccount = () => callFunction<{ deleted: boolean }>('delete-account', {});

export const unregisterPushToken = (token: string) => rpc('unregister_push_token', { p_token: token });

/* ---------- 채팅 ---------- */
/** imageUri: 화면에 보여줄 사진 주소 (비공개 저장소라 1시간짜리 서명 URL) */
export interface Message { id: string; jobId: string; senderId: string; body: string; at: string; imageUri?: string; flagged?: boolean }
interface MessageRow { id: string; job_id: string; sender_id: string; body: string; created_at: string; image_path?: string | null; flagged?: boolean }
const CHAT_BUCKET = 'chat-photos';
const toMessage = (r: MessageRow, signed: Record<string, string> = {}): Message => ({
  id: r.id, jobId: r.job_id, senderId: r.sender_id, body: r.body ?? '', at: r.created_at,
  imageUri: r.image_path ? signed[r.image_path] : undefined,
  flagged: !!r.flagged,
});
/** 사진 경로들을 서명 URL로 */
async function signChatPhotos(paths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (!paths.length) return out;
  const res = ok(await db().storage.from(CHAT_BUCKET).createSignedUrls(paths, 3600)) as { path: string | null; signedUrl: string }[];
  res.forEach(s => { if (s.path) out[s.path] = s.signedUrl; });
  return out;
}
async function withPhotos(rows: MessageRow[]): Promise<Message[]> {
  const paths = rows.flatMap(r => (r.image_path ? [r.image_path] : []));
  const signed = await signChatPhotos(paths);
  return rows.map(r => toMessage(r, signed));
}

export async function loadMessages(jobId: string): Promise<Message[]> {
  const rows = ok(await db().from('messages').select('*').eq('job_id', jobId).order('created_at').limit(500)) as MessageRow[];
  return withPhotos(rows);
}

/** 메시지 보내기. 사진이 있으면 먼저 저장소에 올리고 경로를 함께 저장합니다. */
export async function sendMessage(jobId: string, body: string, imageUri?: string): Promise<Message> {
  let image_path: string | undefined;
  if (imageUri) {
    const res = await fetch(imageUri);
    const blob = await res.arrayBuffer();
    const type = res.headers.get('content-type');
    const contentType = type?.startsWith('image/') ? type : 'image/jpeg';
    const ext = contentType.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
    image_path = `${jobId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    ok(await db().storage.from(CHAT_BUCKET).upload(image_path, blob, { contentType, upsert: false }));
  }
  const row = ok(await db().from('messages').insert({ job_id: jobId, body, ...(image_path ? { image_path } : {}) }).select('*').single()) as MessageRow;
  const [m] = await withPhotos([row]);
  return imageUri && !m.imageUri ? { ...m, imageUri } : m;
}

/** 이 의뢰의 새 메시지를 실시간으로 받습니다. 해제 함수를 돌려줍니다. */
export function subscribeMessages(jobId: string, onMessage: (m: Message) => void) {
  const ch = db().channel(`chat-${jobId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `job_id=eq.${jobId}` },
      p => { withPhotos([p.new as MessageRow]).then(([m]) => onMessage(m)).catch(() => onMessage(toMessage(p.new as MessageRow))); })
    .subscribe();
  return () => { db().removeChannel(ch); };
}

/* ---------- 채팅 신고·차단 (supabase_chat_report_block.sql) ---------- */
export type ReportReason = 'harassment' | 'inappropriate' | 'scam' | 'offapp' | 'spam' | 'other';
export const REPORT_REASONS: ReportReason[] = ['harassment', 'inappropriate', 'scam', 'offapp', 'spam', 'other'];
/** 이 채팅의 차단 상태. SQL 실행 전이면 둘 다 false */
export async function chatBlockState(jobId: string): Promise<{ iBlocked: boolean; blocked: boolean }> {
  const { data, error } = await db().rpc('chat_block_state', { p_job: jobId });
  if (error || !data) return { iBlocked: false, blocked: false };
  return { iBlocked: !!data.i_blocked, blocked: !!data.blocked };
}
export const blockChatPartner = (jobId: string) => rpc('block_chat_partner', { p_job: jobId });
export const unblockChatPartner = (jobId: string) => rpc('unblock_chat_partner', { p_job: jobId });
export const reportChat = (jobId: string, messageId: string | null, reason: ReportReason, details: string, block: boolean) =>
  rpc('report_chat', { p_job: jobId, p_message: messageId, p_reason: reason, p_details: details, p_block: block });

export interface AdminChatReport {
  id: string; at: string; status: 'open' | 'resolved' | 'dismissed'; action: 'hidden' | 'suspended' | 'none' | null;
  reason: ReportReason; details: string; adminNote: string; resolvedAt: string | null; alsoBlocked: boolean;
  messageId: string | null; messageBody: string; hasImage: boolean; messageRemoved: boolean;
  jobId: string | null; jobAddress: string; jobStatus: string;
  reporterName: string; reporterEmail: string; reporterIsClient: boolean;
  reportedId: string | null; reportedName: string; reportedEmail: string; reportedSuspended: boolean; reportedTotal: number;
}
export async function adminChatReports(): Promise<AdminChatReport[]> {
  const rows = (ok(await db().rpc('admin_chat_reports', { p_limit: 300 })) as any[]) ?? [];
  return rows.map(r => ({
    id: r.id, at: r.created_at, status: r.status, action: r.action ?? null, reason: r.reason, details: r.details ?? '',
    adminNote: r.admin_note ?? '', resolvedAt: r.resolved_at ?? null, alsoBlocked: !!r.also_blocked,
    messageId: r.message_id ?? null, messageBody: r.message_body ?? '', hasImage: !!r.has_image, messageRemoved: !!r.message_removed,
    jobId: r.job_id ?? null, jobAddress: r.job_address ?? '', jobStatus: r.job_status ?? '',
    reporterName: r.reporter_name ?? '', reporterEmail: r.reporter_email ?? '', reporterIsClient: !!r.reporter_is_client,
    reportedId: r.reported_id ?? null, reportedName: r.reported_name ?? '', reportedEmail: r.reported_email ?? '',
    reportedSuspended: !!r.reported_suspended, reportedTotal: Number(r.reported_total) || 0,
  }));
}
export const adminResolveChatReport = (id: string, action: 'hidden' | 'suspended' | 'none', note: string) =>
  rpc('admin_resolve_chat_report', { p_report: id, p_action: action, p_note: note });

/** 내가 받은 채팅 경고 횟수 (supabase_chat_guard_v2.sql 실행 전이면 0) */
export async function myChatWarnings(): Promise<number> {
  const { data, error } = await db().rpc('my_chat_warnings');
  return error ? 0 : Number(data) || 0;
}

/* ---------- 관리자 ---------- */
export interface Violation {
  id: number; at: string; senderId: string; senderName: string; senderEmail: string; senderIsMate: boolean; senderSuspended: boolean;
  senderTotal: number; jobId: string | null; jobAddress: string; original: string; masked: string; reasons: string[];
}
export async function adminViolations(): Promise<Violation[]> {
  const rows = ok(await db().rpc('admin_chat_violations', { p_limit: 1000 })) as any[];
  return (rows ?? []).map(r => ({
    id: r.id, at: r.created_at, senderId: r.sender_id, senderName: r.sender_name, senderEmail: r.sender_email,
    senderIsMate: !!r.sender_is_mate, senderSuspended: !!r.sender_suspended, senderTotal: r.sender_total,
    jobId: r.job_id, jobAddress: r.job_address, original: r.original_body, masked: r.masked_body, reasons: r.reasons ?? [],
  }));
}
export interface AdminDispute {
  id: string; jobId: string; at: string; resolvedAt: string | null; status: Dispute['status']; category: DisputeCategory; details: string; adminNote: string;
  address: string; tier: string; priceCents: number; date: string; time: string;
  requesterName: string; requesterEmail: string; mateName: string; mateEmail: string;
  paymentStatus: string | null; coupon: string | null; paidCents: number | null;
  checkinAt: string | null; checkinDistanceM: number | null; reportAt: string | null; reportSummary: string; photoCount: number; hasVideo: boolean;
  fixRequest: string; fixDueAt: string | null; fixNote: string; fixPhotos: string[]; fixAt: string | null;
  refundPct: number | null; refundCents: number | null; payoutCents: number | null;
}
export async function adminDisputes(): Promise<AdminDispute[]> {
  const rows = (ok(await db().rpc('admin_disputes', { p_limit: 500 })) as any[]) ?? [];
  const out: AdminDispute[] = rows.map(r => ({
    id: r.id, jobId: r.job_id, at: r.created_at, resolvedAt: r.resolved_at, status: r.status, category: r.category, details: r.details, adminNote: r.admin_note ?? '',
    address: r.job_address, tier: r.tier, priceCents: r.price_cents, date: r.inspect_date, time: r.inspect_time,
    requesterName: r.requester_name, requesterEmail: r.requester_email, mateName: r.mate_name, mateEmail: r.mate_email,
    paymentStatus: r.payment_status, coupon: r.coupon, paidCents: r.paid_cents,
    checkinAt: r.checkin_at, checkinDistanceM: r.checkin_distance_m, reportAt: r.report_at, reportSummary: r.report_summary ?? '',
    photoCount: r.photo_count ?? 0, hasVideo: !!r.has_video,
    fixRequest: r.fix_request ?? '', fixDueAt: r.fix_due_at ?? null, fixNote: r.fix_note ?? '', fixPhotos: [], fixAt: r.fix_submitted_at ?? null,
    refundPct: r.refund_pct ?? null, refundCents: r.refund_cents ?? null, payoutCents: r.payout_cents ?? null,
  }));
  // 보완 사진 서명 URL (관리자 읽기 권한은 supabase_disputes_v2.sql에 있어요)
  const paths = rows.flatMap(r => ((r.fix_photos ?? []) as { path?: string }[]).map(p => p.path).filter((x): x is string => !!x));
  if (paths.length) {
    const res = await db().storage.from('report-photos').createSignedUrls(paths, 3600);
    if (!res.error) {
      const m: Record<string, string> = {};
      (res.data as { path: string | null; signedUrl: string }[]).forEach(x => { if (x.path && x.signedUrl) m[x.path] = x.signedUrl; });
      out.forEach((d, i) => { d.fixPhotos = ((rows[i].fix_photos ?? []) as { path?: string }[]).map(p => (p.path ? m[p.path] : '')).filter(Boolean); });
    }
  }
  return out;
}
export const resolveDispute = (jobId: string, action: 'release' | 'partial' | 'refund', note: string, pct?: number) =>
  callFunction<{ status: string }>('resolve-dispute', { job_id: jobId, action, note, ...(pct ? { pct } : {}) });
export const requestDisputeFix = (jobId: string, message: string, hours = 48) =>
  rpc('admin_request_fix', { p_job: jobId, p_message: message, p_hours: hours });

/** Mate: 보완 메모와 사진 제출. 사진은 report-photos/<job>/fix-... 에 올려요 */
export async function submitDisputeFix(jobId: string, note: string, photoUris: string[]) {
  const photos: { path: string }[] = [];
  for (const [i, uri] of photoUris.entries()) {
    const blob = await (await fetch(uri)).arrayBuffer();
    const path = `${jobId}/fix-${Date.now()}-${i}.jpg`;
    ok(await db().storage.from('report-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
    photos.push({ path });
  }
  await rpc('submit_dispute_fix', { p_job: jobId, p_note: note, p_photos: photos });
}
export const adminSetSuspended = (userId: string, on: boolean) => rpc('admin_set_suspended', { p_user: userId, p_suspended: on });

/** Mate의 새 의뢰 알림 위치 (본인만 볼 수 있음). supabase_job_alerts.sql 실행 전이면 null */
export interface MateArea { lat: number; lng: number; label: string }
export async function getMateArea(userId: string): Promise<MateArea | null> {
  const res = await db().from('mate_areas').select('lat, lng, label').eq('mate_id', userId).maybeSingle();
  if (res.error) return null;
  return res.data as MateArea | null;
}
export const setMateArea = (a: MateArea) => rpc('set_mate_area', { p_lat: a.lat, p_lng: a.lng, p_label: a.label });
export const clearMateArea = () => rpc('clear_mate_area', {});

/** 관리자: 취소 내역 (supabase_cancel_reasons.sql) */
export interface AdminCancel {
  id: string; cancelledAt: string; address: string; suburb: string; date: string; time: string;
  tier: string; priceCents: number; reason: string; why: string | null; note: string;
  requesterName: string; mateName: string; payStatus: string | null; amountCents: number; payoutCents: number;
  /** Mate 벌점 기록 (supabase_mate_reliability.sql 뒤) */
  strikeKind: string | null; strikePoints: number; strikeCleared: boolean; matePoints90: number | null;
}
export async function adminCancellations(days = 90): Promise<AdminCancel[]> {
  const rows = (ok(await db().rpc('admin_cancellations', { p_days: days })) as any[]) ?? [];
  return rows.map(r => ({
    id: r.id, cancelledAt: r.cancelled_at, address: r.address ?? '', suburb: r.suburb ?? '', date: r.inspect_date, time: r.inspect_time ?? '',
    tier: r.tier, priceCents: r.price_cents ?? 0, reason: r.reason ?? 'client_open', why: r.why ?? null, note: r.note ?? '',
    requesterName: r.requester_name ?? '', mateName: r.mate_name ?? '', payStatus: r.pay_status ?? null,
    amountCents: r.amount_cents ?? 0, payoutCents: r.payout_cents ?? 0,
    strikeKind: r.strike_kind ?? null, strikePoints: Number(r.strike_points ?? 0), strikeCleared: !!r.strike_cleared,
    matePoints90: r.mate_points_90 == null ? null : Number(r.mate_points_90),
  }));
}
export const adminClearStrike = (jobId: string, note?: string) => rpc('admin_clear_strike', { p_job: jobId, p_note: note ?? null });

/** Mate 본인: 최근 90일 노쇼·늦은 취소 기록 */
export interface MyReliability { points: number; noShows: number; lateCancels: number; blockedUntil: string | null; suspended: boolean }
export async function myReliability(): Promise<MyReliability | null> {
  const rows = (ok(await db().rpc('my_reliability')) as any[]) ?? [];
  const r = rows[0];
  return r ? { points: Number(r.points) || 0, noShows: r.no_shows ?? 0, lateCancels: r.late_cancels ?? 0, blockedUntil: r.blocked_until ?? null, suspended: !!r.suspended } : null;
}

/** 관리자: 아직 Mate가 정해지지 않은 의뢰 (supabase_admin_open_jobs.sql) */
export interface AdminOpenJob {
  id: string; createdAt: string; address: string; suburb: string; date: string; time: string;
  tier: string; priceCents: number; rent: number; applicants: number; alertStage: number;
  /** 매물 10km 안에 알림 위치를 둔 Mate 수. 주소 좌표를 못 찾았으면 null */
  matesNear: number | null; prefLang: string | null; requesterId: string; requesterName: string; past: boolean;
}
export async function adminOpenJobs(days = 60): Promise<AdminOpenJob[]> {
  const rows = (ok(await db().rpc('admin_open_jobs', { p_days: days })) as any[]) ?? [];
  return rows.map(r => ({
    id: r.id, createdAt: r.created_at, address: r.address, suburb: r.suburb, date: r.inspect_date, time: r.inspect_time,
    tier: r.tier, priceCents: r.price_cents ?? 0, rent: r.rent ?? 0, applicants: r.applicants ?? 0, alertStage: r.alert_stage ?? 0,
    matesNear: r.has_geo ? (r.mates_near ?? 0) : null, prefLang: r.pref_lang ?? null,
    requesterId: r.requester_id, requesterName: r.requester_name ?? '', past: !!r.past,
  }));
}
