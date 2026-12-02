// 앱 상태. MVP 데모에서는 메모리에만 보관합니다.
// 실서비스에서는 이 훅의 내부를 Supabase(jobs, reports, reviews 테이블 + Realtime)로 바꾸면
// 화면 코드는 그대로 둘 수 있게 인터페이스를 좁게 유지했습니다.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { MATES, seedJobs, type Job } from './domain';

export type Mode = 'requester' | 'mate';

interface Store {
  jobs: Job[];
  mode: Mode;
  setMode: (m: Mode) => void;
  update: (id: string, patch: Partial<Job>) => void;
  create: (job: Omit<Job, 'id' | 'status' | 'applicants' | 'km' | 'mine' | 'requester'>) => string;
  reset: () => void;
  toast: string | null;
  showToast: (msg: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>(seedJobs);
  const [mode, setMode] = useState<Mode>('requester');
  const [toast, setToast] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const update = useCallback((id: string, patch: Partial<Job>) => {
    setJobs(js => js.map(j => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  const create = useCallback<Store['create']>(input => {
    const id = 'j' + Date.now();
    setJobs(js => [{ ...input, id, mine: true, requester: '나', status: 'open', km: 1.4, applicants: [] }, ...js]);
    // 데모: 잠시 후 다른 Mate가 지원하는 상황을 흉내냅니다.
    timers.current.push(setTimeout(() => {
      let applied = false;
      setJobs(js => js.map(j => {
        if (j.id !== id || j.status !== 'open' || j.applicants.includes('m3')) return j;
        applied = true;
        return { ...j, applicants: [...j.applicants, 'm3'] };
      }));
      setTimeout(() => applied && setToast(`${MATES.m3.name} 님이 지원했어요`), 0);
    }, 4000));
    return id;
  }, []);

  const reset = useCallback(() => { setJobs(seedJobs()); setMode('requester'); }, []);

  const value = useMemo(() => ({ jobs, mode, setMode, update, create, reset, toast, showToast: setToast }), [jobs, mode, update, create, reset, toast]);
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
