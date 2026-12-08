// 의뢰인 ↔ 배정된 Mate 채팅.
// * 실서비스: Supabase messages 표 + 실시간 구독. 상대에게는 서버가 푸시 알림을 보냅니다.
// * 데모: 메모리에만 저장하고, 잠시 후 상대가 답장하는 것처럼 흉내냅니다.
import { useCallback, useEffect, useState } from 'react';

import type { Job } from './domain';
import * as live from './live';
import { useStore } from './store';

export type Message = live.Message;

/** 채팅할 수 있는 의뢰인지: 결제가 끝나 Mate가 배정됐고 취소되지 않은 의뢰 */
export const canChat = (job: Job) => !!job.mateId && !!job.paid && job.status !== 'open' && job.status !== 'cancelled';

/** 완료 후 이 기간이 지나면 새 메시지를 보낼 수 없습니다 (서버 규칙과 같은 값) */
export const CHAT_DAYS_AFTER_DONE = 7;
/** 지금 메시지를 보낼 수 있는지 */
export const chatWritable = (job: Job) =>
  canChat(job) && !(job.status === 'completed' && job.completedAt && Date.now() - new Date(job.completedAt).getTime() > CHAT_DAYS_AFTER_DONE * 864e5);

/** 서버가 연락처를 가린 자리 표시 (DB에 이 글자로 저장됨) */
export const HIDDEN = '[contact hidden]';

/** 데모용: 서버(SQL mask_contacts)와 같은 규칙으로 연락처를 가립니다. 실서비스는 서버가 합니다. */
export function maskContacts(s: string) {
  return s
    .replace(/[A-Za-z0-9._%+-]+\s*(@|\(at\)|\[at\]|\s+at\s+)\s*[A-Za-z][A-Za-z0-9-]*(\s*(\.|\(dot\)|\[dot\]|\s+dot\s+)\s*[A-Za-z]{2,})+/gi, HIDDEN)
    .replace(/(https?:\/\/|www\.)\S+/gi, HIDDEN)
    .replace(/\b[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.(com|net|org|io|me|app|ly|co|au|kr)\b(\/\S*)?/gi, HIDDEN)
    .replace(/\(?(\+?\s*61|\b0)[\s().-]*[2-478]([\s().-]*\d){8}/g, HIDDEN)
    .replace(/\b01[016789]([\s.-]*\d){7,8}/g, HIDDEN)
    .replace(/\+\s*\d{1,3}([\s().-]*\d){6,}/g, HIDDEN);
}

/* 데모용 메모리 저장소 */
const demo = new Map<string, Message[]>();
const demoListeners = new Set<() => void>();
const demoPush = (m: Message) => {
  demo.set(m.jobId, [...(demo.get(m.jobId) ?? []), m]);
  demoListeners.forEach(f => f());
};

export function useChat(job: Job | undefined) {
  const { live: isLive, meId, mode, t, showToast } = useStore();
  const jobId = job?.id;
  // 데모에서는 의뢰인 모드의 나를 'me'로 둡니다 (Mate 모드의 나는 meId)
  const myId = isLive ? meId : mode === 'mate' ? meId : 'me';
  const demoOtherId = mode === 'mate' ? 'me' : job?.mateId ?? 'other';
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(isLive);

  useEffect(() => {
    if (!jobId) return;
    if (!isLive) {
      const sync = () => setMessages(demo.get(jobId) ?? []);
      sync();
      demoListeners.add(sync);
      return () => { demoListeners.delete(sync); };
    }
    let alive = true;
    const add = (m: Message) => setMessages(ms => (ms.some(x => x.id === m.id) ? ms : [...ms, m]));
    const unsub = live.subscribeMessages(jobId, add);
    live.loadMessages(jobId)
      .then(ms => { if (alive) setMessages(prev => [...ms, ...prev.filter(p => !ms.some(m => m.id === p.id))]); })
      .catch(e => showToast(t('error', { msg: (e as Error).message })))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; unsub(); };
  }, [jobId, isLive, t, showToast]);

  /** 글, 사진(imageUri) 또는 둘 다 보내기 */
  const send = useCallback(async (body: string, imageUri?: string) => {
    const text = body.trim();
    if (!jobId || (!text && !imageUri)) return false;
    if (!isLive) {
      const body = maskContacts(text);
      demoPush({ id: String(Date.now()), jobId, senderId: myId, body, at: new Date().toISOString(), imageUri });
      if (body !== text) showToast(t('chat.maskedToast'));
      setTimeout(() => demoPush({ id: String(Date.now() + 1), jobId, senderId: demoOtherId, body: t('chat.demoReply'), at: new Date().toISOString() }), 1500);
      return true;
    }
    try {
      const m = await live.sendMessage(jobId, text, imageUri);
      if (m.body.includes(HIDDEN) && !text.includes(HIDDEN)) showToast(t('chat.maskedToast'));
      setMessages(ms => (ms.some(x => x.id === m.id) ? ms : [...ms, m]));
      return true;
    } catch (e) {
      showToast(t('error', { msg: (e as Error).message }));
      return false;
    }
  }, [jobId, isLive, myId, demoOtherId, t, showToast]);

  return { messages, loading, send, myId };
}
