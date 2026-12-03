// 앱 상태. MVP 데모에서는 메모리에만 보관합니다.
// 실서비스에서는 이 훅의 내부를 Supabase(jobs, reports, reviews 테이블 + Realtime)로 바꾸면
// 화면 코드는 그대로 둘 수 있게 인터페이스를 좁게 유지했습니다.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { MATES, seedJobs, type Job } from './domain';
import { formatDate, makeT, type Lang, type TFn } from './i18n';

export type Mode = 'requester' | 'mate';
type NewJob = Omit<Job, 'id' | 'status' | 'applicants' | 'km' | 'mine' | 'requester' | 'paid'>;

interface Store {
  jobs: Job[];
  mode: Mode;
  setMode: (m: Mode) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFn;
  fmtDate: (iso: string) => string;
  update: (id: string, patch: Partial<Job>) => void;
  /** 의뢰 등록. 결제는 하지 않고 Mate 모집만 시작합니다. */
  create: (job: NewJob) => string;
  /** 의뢰인이 Mate를 선택하고 바로 결제. 금액은 리포트 확인 전까지 보관됩니다. */
  bookAndPay: (jobId: string, mateId: string) => void;
  reset: () => void;
  toast: string | null;
  showToast: (msg: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>(seedJobs);
  const [mode, setMode] = useState<Mode>('requester');
  const [lang, setLang] = useState<Lang>('en'); // TODO: 기기 언어(expo-localization)로 초기값, 선택값 저장
  const [toast, setToast] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const t = useMemo(() => makeT(lang), [lang]);
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const update = useCallback((id: string, patch: Partial<Job>) => {
    setJobs(js => js.map(j => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  const create = useCallback<Store['create']>(input => {
    const id = 'j' + Date.now();
    setJobs(js => [{ ...input, id, mine: true, requester: 'Me', status: 'open', km: 1.4, applicants: [] }, ...js]);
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
  }, []);

  const bookAndPay = useCallback((jobId: string, mateId: string) => {
    // TODO: Stripe PaymentSheet 결제 성공 후에만 배정 (서버에서 PaymentIntent 생성, 지급 보류)
    setJobs(js => js.map(j => (j.id === jobId && j.status === 'open' ? { ...j, status: 'assigned', mateId, paid: true } : j)));
  }, []);

  const reset = useCallback(() => { setJobs(seedJobs()); setMode('requester'); }, []);

  const value = useMemo<Store>(() => ({
    jobs, mode, setMode, lang, setLang, t, fmtDate: (s: string) => formatDate(s, lang),
    update, create, bookAndPay, reset, toast, showToast: setToast,
  }), [jobs, mode, lang, t, update, create, bookAndPay, reset, toast]);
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
