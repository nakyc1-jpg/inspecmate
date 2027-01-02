// 앱 상태.
// * Supabase 키가 없으면(데모 모드) 예시 데이터를 메모리에서만 다룹니다.
// * 키가 있으면(실서비스 모드) 로그인한 사용자 기준으로 Supabase에서 읽고 쓰며,
//   결제는 Stripe Checkout, Mate 정산은 Stripe Connect를 서버 함수로 처리합니다.
// 화면은 두 모드 모두 같은 인터페이스(아래 Store)만 씁니다.
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { FEE_TIERS, MATES, ME_MATE, VIDEO, feeTierFor, payout, type FeeInfo, addDays, nowTime, surchargeFor, seedJobs, isLateCancel, isLateReschedule, type CallContact, type CancelReason, type RefusalKind, type Credit, type DisputeCategory, type Job, type Mate, type Promos, type Report, type SpokenId, type TierId } from './domain';
import { formatDate, makeT, type Lang, type TFn } from './i18n';
import * as live from './live';
import { authStorage } from './auth-storage';
import { getPushToken } from './push';
import { LIVE, supabase } from './supabase';
import { webStartLang } from './web-intent';
import { isLang } from './i18n';

export type Mode = 'requester' | 'mate';
/** 가입할 때 고른 이용 방식. 의뢰인(client) / Mate. 둘 다 쓸 수도 있어요. */
export type Role = 'client' | 'mate';
const ALL_ROLES: Role[] = ['client', 'mate'];

/**
 * 이 계정이 쓰는 역할. 가입 때 고른 값(user_metadata.roles)을 따르고,
 * 예전 계정(값 없음)과 데모는 둘 다. Mate로 이미 등록된 사람은 mate 포함.
 */
function rolesOf(session: Session | null, isMate: boolean): Role[] {
  if (!LIVE) return ALL_ROLES;
  const raw = session?.user.user_metadata?.roles;
  if (!Array.isArray(raw)) return ALL_ROLES;
  const set = new Set(raw.filter((r): r is Role => r === 'client' || r === 'mate'));
  if (isMate) set.add('mate');
  const out = ALL_ROLES.filter(r => set.has(r));
  return out.length ? out : ALL_ROLES;
}
export type NewJob = live.NewJobInput;
export type ReportInput = Omit<Report, 'submittedAt'>;

interface Store {
  /** 실서비스 모드(Supabase 연결) 여부 */
  live: boolean;
  session: Session | null;
  /** 로그인 세션 확인이 끝났는지 */
  authReady: boolean;
  profile: live.Profile | null;
  signOut: () => Promise<void>;

  jobs: Job[];
  mates: Record<string, Mate>;
  /** Mate 모드에서의 내 id (데모는 m1) */
  meId: string;
  /** Mate로 등록돼 있는지 (데모는 항상 true) */
  isMate: boolean;
  /** Mate 본인 등급·운영 수수료 (SQL 실행 전이면 시작 등급 20%) */
  feeInfo: FeeInfo;
  /** 이 의뢰로 내가(Mate) 받는 돈: 고정된 수수료 → 없으면 지금 등급 */
  payoutOf: (job: Job) => number;
  loading: boolean;
  refresh: () => Promise<unknown>;

  mode: Mode;
  setMode: (m: Mode) => void;
  /** 이 계정이 쓰는 역할 (하나면 위쪽 의뢰인/Mate 전환이 숨겨져요) */
  roles: Role[];
  /** 다른 역할도 쓰기 시작 (내 정보 화면) */
  addRole: (r: Role) => Promise<boolean>;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFn;
  fmtDate: (iso: string) => string;
  toast: string | null;
  /** 앱 안 알림 배너 (새 의뢰 등). 누르면 해당 화면으로 */
  alert: live.AppAlert | null;
  dismissAlert: () => void;
  /** Mate: 새 의뢰 이메일 알림 켜기/끄기 */
  setJobEmail: (on: boolean) => Promise<boolean>;
  /** 5분 동안 안 읽은 채팅 메시지를 메일로 받기 */
  setChatEmail: (on: boolean) => Promise<boolean>;
  showToast: (msg: string) => void;

  /** 의뢰 등록. 결제는 하지 않고 Mate 모집만 시작합니다. 실패하면 null */
  create: (job: NewJob) => Promise<string | null>;
  cancel: (jobId: string, why?: string, note?: string) => Promise<boolean>;
  /** 예약(결제) 뒤 취소. 결과 이유를 돌려줘요 (실패하면 null) */
  cancelBooking: (jobId: string, kind: 'client' | 'mate' | 'no_show' | 'reschedule', why?: string, note?: string) => Promise<CancelReason | null>;
  /** Mate: 의뢰가 바뀐 뒤 그래도 할 수 있는지 답하기 (false = 지원 취소) */
  reconfirm: (jobId: string, ok: boolean) => Promise<boolean>;
  /** 담당 Mate: 결제 뒤 일정 변경 요청에 답하기 */
  replyReschedule: (jobId: string, ok: boolean) => Promise<boolean>;
  /** 의뢰인: 일정 변경 요청 거두기 / Mate가 못 간다고 한 뒤 원래 일정으로 진행 */
  clearReschedule: (jobId: string) => Promise<boolean>;
  /** 의뢰인: 등록한 의뢰 고치기. 바뀐 내용은 담당 Mate(또는 지원한 Mate)에게 알림으로 가요 */
  update: (jobId: string, edit: live.JobEdit) => Promise<boolean>;
  apply: (jobId: string) => Promise<boolean>;
  /** 의뢰인이 Mate를 선택하고 바로 결제. 결제가 확인되면 true. 금액은 리포트 확인 전까지 보관됩니다. */
  bookAndPay: (jobId: string, mateId: string, useCredit?: boolean) => Promise<boolean | null>;
  /** 부스트: 지원한 Mate가 없을 때 금액 올리고 더 넓게 다시 알리기. amount = 올린 뒤 합계(A$10 또는 20) */
  boost: (jobId: string, amount: number) => Promise<boolean>;
  /** 할인 현황 (신규 쿠폰 대상 여부, 사용 가능한 묶음권 쿠폰) */
  promos: Promos;
  /** 3회 묶음권 구매 (Stripe 결제). 쿠폰이 발급되면 true */
  /** true: 쿠폰 발급됨, false: 아직 결제 확인 전, null: 오류(오류 안내는 이미 표시) */
  buyBundle: (tier: TierId) => Promise<boolean | null>;
  /** 묶음권 쿠폰으로 Mate 예약 (결제창 없음) */
  bookWithCredit: (jobId: string, mateId: string) => Promise<boolean>;
  /** GPS 체크인: 기기 위치를 받아 서버가 매물과의 거리를 확인. 데모는 위치 확인 없이 note로 체크인 */
  checkIn: (jobId: string, demoNote: string) => Promise<boolean>;
  /** 리포트 제출. onProgress: 영상 업로드 진행률 0~1 */
  submitReport: (jobId: string, report: ReportInput, onProgress?: (p: number) => void) => Promise<boolean>;
  /** Premium: 의뢰인이 영상통화 받을 앱과 번호/이메일 저장 */
  setCallContact: (jobId: string, c: CallContact) => Promise<boolean>;
  /** Mate: 중개인이 입장·촬영을 거부했다고 신고 (체크인 뒤). 관리자가 승인하면 환불·지급 */
  reportRefusal: (jobId: string, kind: RefusalKind, agentName: string, agency: string, reason: string) => Promise<boolean>;
  /** 의뢰인: 인스펙션 대리 확인서 서명 (이름 적고 동의) */
  signAuthority: (jobId: string, name: string) => Promise<boolean>;
  /** 리포트 확인 → 의뢰 완료, Mate에게 지급 */
  confirm: (jobId: string) => Promise<boolean>;
  dispute: (jobId: string, category: DisputeCategory, details: string) => Promise<boolean>;
  /** Mate: 보완 요청에 메모·사진으로 답하기 */
  submitFix: (jobId: string, note: string, photoUris: string[]) => Promise<boolean>;
  review: (jobId: string, stars: number, text: string) => Promise<boolean>;
  /** Mate 등록 + 정산 계좌 연결 (Stripe). 준비 완료 true, 미완료 false, 오류 null(오류 안내는 이미 표시) */
  setupPayouts: (checkOnly?: boolean) => Promise<boolean | null>;
  /** Mate: 할 수 있는 언어 저장 */
  setMateLangs: (langs: SpokenId[]) => Promise<boolean>;
  reset: () => void;

  /** 이 의뢰에 아직 안 읽은 채팅 메시지가 있는지 */
  hasUnread: (job: Job) => boolean;
  /** 채팅을 읽음으로 표시 (채팅 화면에서 호출) */
  markChatRead: (jobId: string, at?: string) => void;
}

const READ_KEY = 'inspecmate.chatRead';
function loadReads(): Record<string, string> {
  try { return JSON.parse(authStorage?.getItem(READ_KEY) ?? '{}') ?? {}; } catch { return {}; }
}

const Ctx = createContext<Store | null>(null);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** 결제·정산 화면(Stripe)을 열고, 끝나면 앱으로 돌아옵니다. */
async function openStripe(url: string, returnUrl: string) {
  if (Platform.OS === 'web') {
    // 웹은 같은 탭에서 Stripe로 이동했다가 returnUrl로 돌아옵니다(앱이 새로 열림).
    // 이동 중에 뒤 코드가 실행되어 엉뚱한 안내가 뜨지 않도록 끝나지 않는 Promise를 돌려줍니다.
    window.location.assign(url);
    return new Promise<never>(() => {});
  }
  await WebBrowser.openAuthSessionAsync(url, returnUrl);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>(() => (LIVE ? [] : seedJobs()));
  const [mates, setMates] = useState<Record<string, Mate>>(() => (LIVE ? {} : MATES));
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!LIVE);
  const [profile, setProfile] = useState<live.Profile | null>(null);
  // 데모: 신규 쿠폰 대상, 쿠폰 없음에서 시작
  const [liveFee, setLiveFee] = useState<FeeInfo | null>(null);
  const [promos, setPromos] = useState<Promos>({ welcome: true, credits: [] });
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<Mode>('requester');
  const [lang, setLangState] = useState<Lang>(() => webStartLang() ?? 'en'); // 웹: ?lang=ko 또는 브라우저 언어. TODO: 앱은 기기 언어(expo-localization)로
  const langRef = useRef(lang);
  langRef.current = lang;
  const pushToken = useRef<string | null>(null);
  const langSynced = useRef<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [alert, setAlert] = useState<live.AppAlert | null>(null);
  // 채팅을 마지막으로 읽은 시각 (의뢰 id → ISO). 이 기기에만 저장합니다.
  const [reads, setReads] = useState<Record<string, string>>(loadReads);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const t = useMemo(() => makeT(lang), [lang]);
  const tRef = useRef(t);
  tRef.current = t;
  const userId = session?.user.id;
  const meId = LIVE ? userId ?? '' : ME_MATE;

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /* ---------- 실서비스: 로그인 세션 ---------- */
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  /** 서버에서 다시 불러오고, 불러온 의뢰 목록을 돌려줍니다. */
  const refresh = useCallback(async (): Promise<Job[] | null> => {
    if (!LIVE || !userId) return null;
    try {
      const [p, all, pr] = await Promise.all([live.getProfile(userId), live.loadAll(userId), live.loadPromos().catch(() => null)]);
      setProfile(p);
      if (pr) setPromos(pr);
      setJobs(all.jobs);
      setMates(all.mates);
      setLiveFee(all.feeInfo);
      return all.jobs;
    } catch (e) {
      setToast(tRef.current('error', { msg: (e as Error).message }));
      return null;
    }
  }, [userId]);

  useEffect(() => {
    if (!LIVE || !userId) { if (LIVE) { setJobs([]); setProfile(null); } return; }
    setLoading(true);
    refresh().finally(() => setLoading(false));
    // 다른 사용자의 지원·결제·리포트가 바로 보이도록 실시간 구독
    let pending: ReturnType<typeof setTimeout> | undefined;
    const unsub = live.subscribe(() => { clearTimeout(pending); pending = setTimeout(refresh, 400); });
    return () => { clearTimeout(pending); unsub(); };
  }, [userId, refresh]);

  /* ---------- 실서비스: 푸시 알림 토큰 등록 (지원되는 휴대폰에서만) ---------- */
  useEffect(() => {
    if (!LIVE || !userId) return;
    let alive = true;
    getPushToken().then(token => {
      if (!alive || !token) return;
      pushToken.current = token;
      live.registerPushToken(token, Platform.OS).catch(e => console.warn('push register failed', e));
    });
    return () => { alive = false; };
  }, [userId]);

  /* ---------- 실서비스: 앱 안 알림 배너 (푸시가 안 되는 웹·Expo Go에서도 앱을 열어 두면 새 의뢰 알림이 보여요) ---------- */
  useEffect(() => {
    if (!LIVE || !userId) return;
    return live.subscribeAlerts(userId, a => {
      // 휴대폰 푸시가 되는 기기는 푸시 배너가 이미 떠요 (겹치지 않게)
      if (pushToken.current) return;
      setAlert(a);
    });
  }, [userId]);
  useEffect(() => {
    if (!alert) return;
    const id = setTimeout(() => setAlert(null), 10000);
    return () => clearTimeout(id);
  }, [alert]);
  const dismissAlert = useCallback(() => setAlert(null), []);

  /* ---------- 언어: 로그인한 사용자의 저장된 언어를 불러오고, 바꾸면 저장 (알림도 이 언어로 옴) ---------- */
  useEffect(() => {
    if (!profile || langSynced.current === profile.id) return;
    langSynced.current = profile.id;
    if (isLang(profile.lang)) {
      if (profile.lang !== 'en' || langRef.current === 'en') setLangState(profile.lang);
      else live.saveLang(profile.id, langRef.current).catch(() => {});
    }
  }, [profile]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    if (LIVE && userId) live.saveLang(userId, l).catch(() => {});
  }, [userId]);

  const signOut = useCallback(async () => {
    // 로그아웃한 휴대폰으로는 더 이상 알림이 가지 않게 토큰 삭제
    if (pushToken.current) await live.unregisterPushToken(pushToken.current).catch(() => {});
    pushToken.current = null;
    langSynced.current = null;
    // 'local': 이 기기에서만 로그아웃. 기본값(global)은 같은 계정의 다른 기기(휴대폰·PC) 로그인까지 끊어서
    // 그 기기에서 결제 같은 서버 함수가 "Not signed in"으로 막혀요.
    await supabase?.auth.signOut({ scope: 'local' });
    setMode('requester');
  }, []);

  /* ---------- 공통 ---------- */
  const patch = useCallback((id: string, p: Partial<Job>) => {
    setJobs(js => js.map(j => (j.id === id ? { ...j, ...p } : j)));
  }, []);

  /** 실서비스 호출을 감싸서 실패 시 토스트, 성공 시 새로고침 */
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      await refresh();
      return true;
    } catch (e) {
      setToast(tRef.current('error', { msg: (e as Error).message }));
      return false;
    }
  }, [refresh]);

  /* ---------- 동작 ---------- */
  const create = useCallback<Store['create']>(async input => {
    if (LIVE) {
      let id: string | null = null;
      const ok = await run(async () => { id = await live.createJob(input, userId!); });
      return ok ? id : null;
    }
    const id = 'j' + Date.now();
    const { photo, photoUri, authorityName, ...rest } = input;
    const authority = authorityName?.trim() ? { name: authorityName.trim(), signedAt: new Date().toISOString() } : undefined;
    setJobs(js => [{ ...rest, authority, photo: photoUri || photo, id, mine: true, requester: 'Me', status: 'open', km: 1.4, applicants: [], surcharge: surchargeFor(rest.bedrooms) || undefined }, ...js]);
    // 데모: 잠시 후 다른 Mate가 지원하는 상황을 흉내냅니다.
    timers.current.push(setTimeout(() => {
      let applied = false;
      setJobs(js => js.map(j => {
        if (j.id !== id || j.status !== 'open' || j.applicants.includes('m3')) return j;
        applied = true;
        return { ...j, applicants: [...j.applicants, 'm3'] };
      }));
      setTimeout(() => applied && setToast(tRef.current('toast.applicantArrived', { name: MATES.m3.name })), 0);
    }, 4000));
    return id;
  }, [run, userId]);

  const cancel = useCallback(async (jobId: string, why?: string, note?: string) => {
    if (LIVE) {
      return run(async () => {
        try { await live.rpc('cancel_job', { p_job: jobId, p_why: why ?? null, p_note: note ?? null }); }
        catch (e) {
          // 서버에 supabase_cancel_reasons.sql 을 아직 안 돌렸으면 예전 방식(이유 없이)으로 취소
          if (/cancel_job|schema cache|function/i.test((e as Error).message)) await live.rpc('cancel_job', { p_job: jobId });
          else throw e;
        }
      });
    }
    patch(jobId, { status: 'cancelled', cancelReason: 'client_open' });
    return true;
  }, [run, patch]);

  const cancelBooking = useCallback<Store['cancelBooking']>(async (jobId, kind, why, note) => {
    if (LIVE) {
      try {
        const r = await live.cancelBooking(jobId, kind, why, note);
        await refresh();
        return r.reason;
      } catch (e) {
        const msg = (e as Error).message;
        const known = /CANCEL_LOCKED|RESCHEDULE_NOT_DECLINED/.test(msg) ? 'cb.locked' : /NO_SHOW_TOO_EARLY/.test(msg) ? 'cb.tooEarly'
          : /cancel-booking|Failed to send|404/i.test(msg) ? 'cb.needDeploy' : null;
        setToast(known ? tRef.current(known) : tRef.current('error', { msg }));
        return null;
      }
    }
    const j = jobs.find(x => x.id === jobId);
    const reason: CancelReason = kind === 'client' ? (j && isLateCancel(j) ? 'client_late' : 'client')
      : kind === 'reschedule' ? (j && isLateReschedule(j) ? 'client_late' : 'reschedule') : kind;
    if (kind === 'reschedule') patch(jobId, { resched: undefined });
    patch(jobId, { status: 'cancelled', cancelReason: reason });
    return reason;
  }, [jobs, patch, refresh]);

  const update = useCallback(async (jobId: string, edit: live.JobEdit) => {
    if (LIVE) {
      try {
        await live.updateJob(jobId, edit);
        await refresh();
        return true;
      } catch (e) {
        const msg = (e as Error).message;
        // 서버가 막은 이유를 쉬운 말로 (그 사이 Mate가 체크인했거나, 결제 뒤 못 바꾸는 칸)
        const known = /EDIT_LOCKED/.test(msg) ? 'edit.locked' : /EDIT_PAID_FIELD/.test(msg) ? 'edit.paidField'
          : /update_job|schema cache/i.test(msg) ? 'edit.needSql' : null;
        setToast(known ? tRef.current(known) : tRef.current('error', { msg }));
        return false;
      }
    }
    const { date, time, ...rest } = edit;
    // 주소가 바뀌면 대리 확인서 서명을 지워요 (서버의 jobs_authority_address 트리거와 같게)
    const before = jobs.find(j => j.id === jobId);
    // 서버 update_job과 같게: 결제 뒤 일정 변경은 Mate 답을 기다리고, 결제 전 중요한 변경은 지원자에게 다시 물어요
    if (before && (before.paid || before.status === 'assigned') && (date || time)) {
      const nd = date ?? before.date; const nt = time ?? before.time;
      patch(jobId, { ...rest, resched: nd === before.date && nt === before.time ? undefined : { date: nd, time: nt, state: 'pending', at: new Date().toISOString() }, editedAt: new Date().toISOString() });
      return true;
    }
    if (before && !before.paid && before.applicants.length) {
      const keys = [date || time ? 'when' : '', rest.address !== undefined || rest.suburb !== undefined ? 'address' : '',
        rest.tier !== undefined ? 'tier' : '', rest.bedrooms !== undefined ? 'bedrooms' : ''].filter(Boolean);
      if (keys.length) {
        const rc = { ...(before.reconfirm ?? {}) };
        for (const m of before.applicants) rc[m] = [...new Set([...(rc[m] ?? []), ...keys])];
        patch(jobId, { reconfirm: rc });
      }
    }
    const moved = !!before && ((rest.address !== undefined && rest.address !== before.address) || (rest.suburb !== undefined && rest.suburb !== before.suburb));
    patch(jobId, { ...rest, ...(moved ? { authority: undefined } : {}), ...(date ? { date } : {}), ...(time ? { time } : {}),
      ...(rest.bedrooms !== undefined ? { surcharge: surchargeFor(rest.bedrooms) || undefined } : {}), editedAt: new Date().toISOString() });
    return true;
  }, [patch, refresh, jobs]);

  const reconfirm = useCallback(async (jobId: string, ok: boolean) => {
    if (LIVE) return run(() => live.reconfirmApplication(jobId, ok));
    setJobs(js => js.map(j => {
      if (j.id !== jobId) return j;
      const rc = { ...(j.reconfirm ?? {}) };
      delete rc[meId];
      return { ...j, reconfirm: Object.keys(rc).length ? rc : undefined, applicants: ok ? j.applicants : j.applicants.filter(m => m !== meId) };
    }));
    return true;
  }, [run, meId]);

  const replyReschedule = useCallback(async (jobId: string, ok: boolean) => {
    if (LIVE) return run(() => live.replyReschedule(jobId, ok));
    setJobs(js => js.map(j => (j.id !== jobId || !j.resched ? j
      : ok ? { ...j, date: j.resched.date, time: j.resched.time, resched: undefined } : { ...j, resched: { ...j.resched, state: 'declined' } })));
    return true;
  }, [run]);

  const clearReschedule = useCallback(async (jobId: string) => {
    if (LIVE) return run(() => live.clearReschedule(jobId));
    patch(jobId, { resched: undefined });
    return true;
  }, [run, patch]);

  const apply = useCallback(async (jobId: string) => {
    if (LIVE) {
      try { await live.apply(jobId, meId); await refresh(); return true; }
      catch (e) {
        const msg = (e as Error).message;
        const m = /APPLY_BLOCKED (\d{4}-\d{2}-\d{2})/.exec(msg);
        setToast(m ? tRef.current('rel.blocked', { date: formatDate(m[1], langRef.current) }) : tRef.current('error', { msg }));
        return false;
      }
    }
    setJobs(js => js.map(j => (j.id === jobId ? { ...j, applicants: [...j.applicants, meId] } : j)));
    return true;
  }, [refresh, meId]);

  const bookAndPay = useCallback(async (jobId: string, mateId: string, useCredit = false) => {
    if (!LIVE) {
      const job = jobs.find(j => j.id === jobId);
      const credit = useCredit && job ? promos.credits.find(c => c.tier === job.tier) : undefined;
      setJobs(js => js.map(j => (j.id === jobId && j.status === 'open' ? { ...j, status: 'assigned', mateId, paid: true } : j)));
      setPromos(p => ({ welcome: false, credits: credit ? p.credits.filter(c => c.id !== credit.id) : p.credits })); // 데모: 첫 예약에 신규 쿠폰 사용
      return true;
    }
    try {
      const back = Linking.createURL(`/job/${jobId}`);
      const { url } = await live.createCheckout(jobId, mateId, back, useCredit);
      await openStripe(url, back);
      // 결제 확인은 Stripe 웹훅이 서버에서 처리합니다. 반영될 때까지 잠시 기다립니다.
      for (let i = 0; i < 8; i++) {
        const latest = await refresh();
        if (latest?.find(j => j.id === jobId)?.paid) return true;
        await sleep(1500);
      }
      return false;
    } catch (e) {
      const msg = (e as Error).message;
      setToast(/MATE_RECONFIRM/.test(msg) ? tRef.current('rc.waitToast') : tRef.current('error', { msg }));
      return null; // 오류 안내를 '결제 확인 중' 안내로 덮어쓰지 않도록
    }
  }, [refresh, jobs, promos.credits]);

  const buyBundle = useCallback(async (tier: TierId) => {
    if (!LIVE) {
      const exp = addDays(365);
      const add: Credit[] = [0, 1, 2].map(i => ({ id: `c${Date.now()}-${i}`, tier, expiresAt: exp }));
      setPromos(p => ({ ...p, credits: [...p.credits, ...add] }));
      return true;
    }
    try {
      const before = promos.credits.length;
      const back = Linking.createURL('/bundles');
      const { url } = await live.buyBundle(tier, back);
      await openStripe(url, back);
      // 쿠폰 발급은 Stripe 웹훅이 서버에서 처리합니다. 반영될 때까지 잠시 기다립니다.
      for (let i = 0; i < 8; i++) {
        const pr = await live.loadPromos();
        setPromos(pr);
        if (pr.credits.length > before) return true;
        await sleep(1500);
      }
      return false;
    } catch (e) {
      setToast(tRef.current('error', { msg: (e as Error).message }));
      return null; // 오류 안내를 '결제 확인 중' 안내로 덮어쓰지 않도록
    }
  }, [promos.credits.length]);

  const bookWithCredit = useCallback(async (jobId: string, mateId: string) => {
    if (LIVE) return run(() => live.bookWithCredit(jobId, mateId));
    const job = jobs.find(j => j.id === jobId);
    const credit = job && promos.credits.find(c => c.tier === job.tier);
    if (!job || !credit) return false;
    setPromos(p => ({ welcome: false, credits: p.credits.filter(c => c.id !== credit.id) }));
    patch(jobId, { status: 'assigned', mateId, paid: true });
    return true;
  }, [run, jobs, promos.credits, patch]);

  const boost = useCallback(async (jobId: string, amount: number) => {
    if (LIVE) return run(() => live.boostJob(jobId, Math.round(amount * 100)));
    patch(jobId, { boost: amount, boostedAt: new Date().toISOString() });
    return true;
  }, [run, patch]);

  const checkIn = useCallback(async (jobId: string, demoNote: string) => {
    if (!LIVE) {
      patch(jobId, { status: 'checked_in', checkIn: { time: nowTime(), note: demoNote } });
      return true;
    }
    const t = tRef.current;
    let pos: Location.LocationObject;
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) { setToast(t('checkin.noPermission')); return false; }
      pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
    } catch {
      setToast(t('checkin.noLocation'));
      return false;
    }
    try {
      await live.checkIn(jobId, {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        mocked: pos.mocked,
      });
      await refresh();
      return true;
    } catch (e) {
      const d = ((e as { details?: Record<string, unknown> }).details ?? {}) as { code?: string; distance_m?: number; limit_m?: number; date?: string };
      setToast(
        d.code === 'too_early' ? t('checkin.tooEarly')
        : d.code === 'too_far' ? t('checkin.tooFar', { m: String(d.distance_m), limit: String(d.limit_m) })
        : d.code === 'weak_gps' ? t('checkin.weakGps')
        : d.code === 'mock_location' ? t('checkin.mock')
        : t('error', { msg: (e as Error).message }),
      );
      return false;
    }
  }, [refresh, patch]);

  const submitReport = useCallback(async (jobId: string, report: ReportInput, onProgress?: (p: number) => void) => {
    if (LIVE) {
      try {
        await live.submitReport(jobId, report, onProgress);
        await refresh();
        return true;
      } catch (e) {
        const msg = (e as Error).message;
        setToast(msg === 'VIDEO_TOO_LARGE' ? tRef.current('video.tooLarge', { mb: String(VIDEO.MAX_MB) })
          : msg === 'VIDEO_NETWORK' ? tRef.current('video.network')
          : tRef.current('error', { msg }));
        return false;
      }
    }
    // 데모: 영상 업로드를 흉내내 진행률을 보여줍니다.
    if (report.video && onProgress) for (let i = 1; i <= 10; i++) { onProgress(i / 10); await sleep(120); }
    patch(jobId, { status: 'reported', report: { ...report, submittedAt: nowTime() } });
    return true;
  }, [refresh, patch]);

  const setCallContact = useCallback(async (jobId: string, c: CallContact) => {
    if (LIVE) return run(() => live.setCallContact(jobId, c));
    patch(jobId, { callContact: c });
    return true;
  }, [run, patch]);

  const reportRefusal = useCallback(async (jobId: string, kind: RefusalKind, agentName: string, agency: string, reason: string) => {
    if (LIVE) {
      try {
        await live.reportRefusal(jobId, kind, agentName, agency, reason);
        await refresh();
        return true;
      } catch (e) {
        const msg = (e as Error).message;
        const known = /REFUSAL_NEEDS_CHECKIN/.test(msg) ? 'rf.needCheckin' : /REFUSAL_EXISTS/.test(msg) ? 'rf.exists'
          : /report_agent_refusal|schema cache/i.test(msg) ? 'rf.needSql' : null;
        setToast(known ? tRef.current(known) : tRef.current('error', { msg }));
        return false;
      }
    }
    patch(jobId, { refusal: { kind, status: 'pending', agentName, agency, reason, at: new Date().toISOString() } });
    return true;
  }, [refresh, patch]);

  const signAuthority = useCallback(async (jobId: string, name: string) => {
    if (LIVE) return run(() => live.signAuthority(jobId, name));
    patch(jobId, { authority: { name: name.trim(), signedAt: new Date().toISOString() } });
    return true;
  }, [run, patch]);

  const confirm = useCallback(async (jobId: string) => {
    if (LIVE) return run(() => live.releasePayment(jobId));
    patch(jobId, { status: 'completed' });
    return true;
  }, [run, patch]);

  const dispute = useCallback(async (jobId: string, category: DisputeCategory, details: string) => {
    if (LIVE) return run(() => live.rpc('dispute_job', { p_job: jobId, p_category: category, p_details: details }));
    patch(jobId, { status: 'disputed', dispute: { category, details, status: 'open', at: new Date().toISOString() } });
    return true;
  }, [run, patch]);

  const submitFix = useCallback(async (jobId: string, note: string, photoUris: string[]) => {
    if (LIVE) return run(() => live.submitDisputeFix(jobId, note, photoUris));
    setJobs(js => js.map(j => (j.id === jobId && j.dispute
      ? { ...j, dispute: { ...j.dispute, status: 'fix_submitted', fixNote: note, fixPhotos: [...(j.dispute.fixPhotos ?? []), ...photoUris], fixAt: new Date().toISOString() } }
      : j)));
    return true;
  }, [run]);

  const review = useCallback(async (jobId: string, stars: number, text: string) => {
    if (LIVE) return run(() => live.rpc('leave_review', { p_job: jobId, p_stars: stars, p_body: text }));
    patch(jobId, { review: { stars, text } });
    return true;
  }, [run, patch]);

  const setJobEmail = useCallback(async (on: boolean) => {
    if (!LIVE) return true;
    return run(() => live.saveJobEmail(userId!, on));
  }, [run, userId]);

  const setChatEmail = useCallback(async (on: boolean) => {
    if (!LIVE) return true;
    return run(() => live.saveChatEmail(userId!, on));
  }, [run, userId]);

  const setMateLangs = useCallback(async (langs: SpokenId[]) => {
    if (LIVE) return run(() => live.saveMateLangs(userId!, langs));
    setMates(ms => (ms[meId] ? { ...ms, [meId]: { ...ms[meId], langs } } : ms));
    return true;
  }, [run, userId, meId]);

  const setupPayouts = useCallback(async (checkOnly = false) => {
    if (!LIVE) return true;
    try {
      const back = Linking.createURL('/earnings');
      const res = await live.mateOnboarding(back, checkOnly);
      if (!res.ready && res.url) {
        await openStripe(res.url, back);
        const after = await live.mateOnboarding(back, true);
        await refresh();
        return after.ready;
      }
      await refresh();
      return res.ready;
    } catch (e) {
      setToast(tRef.current('error', { msg: (e as Error).message }));
      return null;
    }
  }, [refresh]);

  const hasUnread = useCallback((job: Job) => {
    if (!job.lastMessageAt) return false;
    // 이 기기에서 읽은 시각과 서버에 저장된 시각(다른 기기 포함) 중 늦은 것
    const read = [reads[job.id], job.readAt].filter(Boolean).sort().at(-1);
    return !read || job.lastMessageAt > read;
  }, [reads]);
  const markChatRead = useCallback((jobId: string, at?: string) => {
    const now = new Date().toISOString();
    const when = at && at > now ? at : now; // 기기 시계가 서버보다 느려도 읽음으로 처리
    // 서버에도 읽음 기록 (안 읽은 메시지 메일을 보내지 않게). 실패해도 화면에는 영향 없어요
    if (LIVE) live.markChatReadServer(jobId).catch(() => {});
    setReads(r => {
      if (r[jobId] && r[jobId] >= when) return r;
      const next = { ...r, [jobId]: when };
      try { authStorage?.setItem(READ_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const isMateNow = LIVE ? !!profile?.is_mate : true;
  const roles = useMemo(() => rolesOf(session, isMateNow), [session, isMateNow]);
  const addRole = useCallback(async (r: Role) => {
    if (!supabase || roles.includes(r)) return true;
    const { error } = await supabase.auth.updateUser({ data: { roles: [...roles, r] } });
    if (error) { setToast(tRef.current('error', { msg: error.message })); return false; }
    return true;
  }, [roles]);

  const reset = useCallback(() => {
    if (LIVE) { refresh(); return; }
    setJobs(seedJobs()); setMode('requester'); setPromos({ welcome: true, credits: [] });
  }, [refresh]);

  // 데모: 내 Mate 기록(완료 건수·별점)으로 등급 계산
  const feeInfo = useMemo<FeeInfo>(() => {
    if (LIVE) return liveFee ?? { tier: 'start', rate: FEE_TIERS[0].rate, done: 0, rating: 0 };
    const me = mates[ME_MATE];
    const tier = me ? feeTierFor(me) : FEE_TIERS[0];
    return { tier: tier.id, rate: tier.rate, done: me?.done ?? 0, rating: me?.rating ?? 0 };
  }, [liveFee, mates]);
  const payoutOf = useCallback((job: Job) => payout(job, feeInfo.rate), [feeInfo]);

  const value = useMemo<Store>(() => ({
    live: LIVE, session, authReady, profile, signOut,
    jobs, mates, meId, isMate: LIVE ? !!profile?.is_mate : true, feeInfo, payoutOf, loading, refresh,
    mode, setMode, roles, addRole, lang, setLang, t, fmtDate: (s: string) => formatDate(s, lang), toast, showToast: setToast, alert, dismissAlert, setJobEmail, setChatEmail,
    create, cancel, cancelBooking, update, reconfirm, replyReschedule, clearReschedule, apply, bookAndPay, boost, promos, buyBundle, bookWithCredit, checkIn, submitReport, setCallContact, signAuthority, reportRefusal, confirm, dispute, submitFix, review, setupPayouts, setMateLangs, reset,
    hasUnread, markChatRead,
  }), [session, authReady, profile, signOut, jobs, mates, meId, feeInfo, payoutOf, loading, refresh, mode, roles, addRole, lang, setLang, t, toast, alert, dismissAlert, setJobEmail, setChatEmail,
    create, cancel, cancelBooking, update, reconfirm, replyReschedule, clearReschedule, apply, bookAndPay, boost, promos, buyBundle, bookWithCredit, checkIn, submitReport, setCallContact, signAuthority, reportRefusal, confirm, dispute, submitFix, review, setupPayouts, setMateLangs, reset, hasUnread, markChatRead]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

export function useJob(id: string | undefined) {
  const { jobs } = useStore();
  return jobs.find(j => j.id === id);
}
