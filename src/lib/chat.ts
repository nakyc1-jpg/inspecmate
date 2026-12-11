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

/* 데모용: 서버(SQL mask_contacts, chat_violation_reasons)와 같은 규칙. 실서비스는 서버가 합니다. */
const STRONG = '(?:(?<![A-Za-z0-9])(?:kakao\\s*talk|kakao|katalk|ka\\s*talk|we\\s*chat|weixin|whats\\s*app|telegram|instagram|insta|facebook|snapchat|discord|skype|viber|tiktok)(?![A-Za-z])|카카오톡|카톡|카카오|위챗|웨이신|微信|라인|텔레그램|왓츠앱|왓츠업|왓챕|인스타그램|인스타|페이스북|페북|스냅챗|디스코드|스카이프|바이버|틱톡|아이디)';
const WEAK = '(?:(?<![A-Za-z0-9])(?:line|signal|messenger|fb|ig|tg|wa|snap)(?![A-Za-z])|메신저|시그널)';
const IDW = '(?:(?<![A-Za-z0-9])(?:id|user\\s*name|handle|account)(?![A-Za-z])|아이디|계정)';
const CONN = '(?:[:：=]|->|=>|-|이에요|예요|입니다|은|는|이|가|도|is(?![A-Za-z]))';
const STOP = 'is|me|my|or|and|the|to|for|with|instead|call|calls|calling|video|voice|chat|message|messages|msg|group|app|apps|please|pls|ok|okay|only|now|later|too|also|then|if|so|but|not|no|yes|here|there|maybe|link|talk|works|work|fine|better|easier|good|great|you|your|we|us|it|on|in|at|from|than|are|was|be|can|could|would|should|will|number|contact|mate|inspecto|thanks|thank|id|account|handle|either|again|first|right|though|anyway|use|using|add|send|try|prefer|have|has|had|do|does|dont|just|via|through|by|over|about|let|lets|reply';
const HANDLE = `(?!(?:${STOP})(?:[^A-Za-z0-9._-]|$))[A-Za-z0-9][A-Za-z0-9._-]{2,}`;
const rx = (src: string, flags = 'gi') => new RegExp(src, flags);
const MESSENGER_RULES = [
  rx(`${STRONG}\\s*(?:${IDW})?\\s*(?:${CONN})?\\s*[@＠]?\\s*${HANDLE}`),
  rx(`${WEAK}\\s*(?:${IDW}\\s*(?:${CONN})?|[:：=])\\s*[@＠]?\\s*${HANDLE}`),
  rx(`${IDW}\\s*${CONN}\\s*[@＠]?\\s*${HANDLE}`),
  rx(`(?<![A-Za-z0-9._-])${HANDLE}\\s*(?:(?:on|via|in|at|으로|로|를|을)\\s*)?${STRONG}`),
];

function maskBasic(s: string) {
  return s
    .replace(/[A-Za-z0-9._%+-]+\s*(@|\(at\)|\[at\]|\s+at\s+)\s*[A-Za-z][A-Za-z0-9-]*(\s*(\.|\(dot\)|\[dot\]|\s+dot\s+)\s*[A-Za-z]{2,})+/gi, HIDDEN)
    .replace(/(https?:\/\/|www\.)\S+/gi, HIDDEN)
    .replace(/\b[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.(com|net|org|io|me|app|ly|co|au|kr|cn|gg)\b(\/\S*)?/gi, HIDDEN)
    .replace(/\(?(\+?\s*61|\b0)[\s().-]*[2-478]([\s().-]*\d){8}/g, HIDDEN)
    .replace(/\b01[016789]([\s.-]*\d){7,8}/g, HIDDEN)
    .replace(/\+\s*\d{1,3}([\s().-]*\d){6,}/g, HIDDEN);
}
function maskMessengerIds(s: string) {
  for (const r of MESSENGER_RULES) s = s.replace(r, HIDDEN);
  return s.replace(/(^|[^A-Za-z0-9._%+-])[@＠][A-Za-z0-9._]{3,}/g, `$1${HIDDEN}`);
}
/** 전화번호·이메일·링크·메신저 아이디 가리기 */
export function maskContacts(s: string) {
  return maskMessengerIds(maskBasic(s));
}
/** 앱 밖 거래로 보이는 메시지인지 (서버는 같은 기준으로 위반 기록에 남김) */
export function looksOffApp(s: string) {
  return maskContacts(s) !== s
    || /(whats\s*app|kakao|카톡|카카오|telegram|텔레그램|wechat|we\s*chat|위챗|weixin|instagram|insta\b|인스타|facebook|페이스북|페북|line\s*id|라인\s*아이디|snapchat|discord|viber|skype|메신저로|현금|계좌|입금해|송금|이체|\bcash\b|bank\s*transfer|\bbsb\b|pay\s*id|직거래|앱\s*밖|outside\s*(the\s*)?app|off\s*(the\s*)?app|my (number|mobile|phone|email)|call me|text me|번호\s*(알려|주세요|줘|좀)|연락처\s*(알려|주세요|줘|좀))/i.test(s);
}

/* 데모용 메모리 저장소 */
const demo = new Map<string, Message[]>();
const demoListeners = new Set<() => void>();
let demoWarnings = 0;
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
  /** 방금 보낸 메시지가 앱 밖 거래로 보이면: 지금까지 받은 경고 횟수 */
  const [warning, setWarning] = useState<number | null>(null);
  const dismissWarning = useCallback(() => setWarning(null), []);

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
      const flagged = looksOffApp(text);
      demoPush({ id: String(Date.now()), jobId, senderId: myId, body, at: new Date().toISOString(), imageUri, flagged });
      if (flagged) setWarning(++demoWarnings);
      setTimeout(() => demoPush({ id: String(Date.now() + 1), jobId, senderId: demoOtherId, body: t('chat.demoReply'), at: new Date().toISOString() }), 1500);
      return true;
    }
    try {
      const m = await live.sendMessage(jobId, text, imageUri);
      if (m.flagged) setWarning(Math.max(1, await live.myChatWarnings()));
      else if (m.body.includes(HIDDEN) && !text.includes(HIDDEN)) showToast(t('chat.maskedToast'));
      setMessages(ms => (ms.some(x => x.id === m.id) ? ms : [...ms, m]));
      return true;
    } catch (e) {
      showToast(t('error', { msg: (e as Error).message }));
      return false;
    }
  }, [jobId, isLive, myId, demoOtherId, t, showToast]);

  return { messages, loading, send, myId, warning, dismissWarning };
}
