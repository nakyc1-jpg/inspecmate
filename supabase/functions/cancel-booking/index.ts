// 결제(예약) 뒤 취소 (2026-12-23 YC). 체크인 전(assigned)에만 가능해요.
// 요청: { job_id, kind: 'client' | 'mate' | 'no_show', why?, note? }  (why·note = 취소 이유, 관리자 취소 내역에 보여요)
//  - client  : 의뢰인 취소. 인스펙션 24시간 전보다 이르면 전액 환불,
//              24시간 안이면 75% 환불 + 남은 25%를 평소 결제처럼 Mate 등급 수수료를 떼고 나눠요 (2027-01-02 YC).
//              = Mate는 이 예약에서 원래 받을 금액(payout_cents)의 25%. 부스트는 평소처럼 수수료 없이, 쿠폰 할인은 Inspecto 부담.
//  - mate    : 담당 Mate 취소 → 의뢰인 전액 환불 (묶음권 쿠폰은 복구)
//  - no_show : 인스펙션 시작 60분이 지나도 Mate가 체크인하지 않았을 때 의뢰인이 신고 → 전액 환불
// 응답: { status: 'cancelled', refund_cents, mate_cents }
import { admin, handler, HttpError, json, releaseToMate, requireUser, stripe } from '../_shared/common.ts';

// reschedule: 결제 뒤 의뢰인이 일정을 바꾸려 했는데 Mate가 못 간다고 함 → 의뢰인 취소 (2026-12-28 YC)
//   변경을 요청한 시각이 원래 인스펙션 24시간 전보다 먼저면 전액 환불, 24시간 안이면 보통 취소처럼 75% 환불·25% Mate
type Kind = 'client' | 'mate' | 'no_show' | 'reschedule';
const HOUR = 3600e3;
const LATE_HOURS = 24;       // 이 안에 의뢰인이 취소하면 75% 환불
const CLIENT_REFUND = 0.75;
const NO_SHOW_AFTER_MIN = 60;

/** 인스펙션 시작 시각. 브리즈번(UTC+10, 서머타임 없음) 기준으로 저장돼 있어요. */
const startOf = (date: string, time: string) => new Date(`${date}T${time}:00+10:00`).getTime();
const aud = (c: number) => `A$${(c / 100).toFixed(2).replace(/\.00$/, '')}`;

type L = 'ko' | 'en' | 'ja' | 'zh' | 'es';
type Msg = Record<L, { title: string; body: (a: string, x: string) => string }>;
const MSG: Record<string, Msg> = {
  client_full_client: {
    ko: { title: '예약을 취소했어요', body: a => `${a} 예약을 취소했어요. 전액 환불돼요. 카드 환불은 영업일 기준 5~10일 걸릴 수 있어요.` },
    en: { title: 'Booking cancelled', body: a => `Your booking for ${a} is cancelled and fully refunded. Card refunds can take 5–10 business days.` },
    ja: { title: '予約をキャンセルしました', body: a => `${a} の予約をキャンセルしました。全額返金されます。カードへの返金には5〜10営業日かかる場合があります。` },
    zh: { title: '预约已取消', body: a => `${a} 的预约已取消，将全额退款。退回银行卡可能需要5–10个工作日。` },
    es: { title: 'Reserva cancelada', body: a => `Tu reserva para ${a} se canceló y se reembolsó por completo. Los reembolsos a tarjeta pueden tardar 5–10 días hábiles.` },
  },
  client_late_client: {
    ko: { title: '예약을 취소했어요', body: (a, x) => `${a} 예약을 취소했어요. 24시간 안 취소라서 ${x}이 환불되고, 나머지는 Mate에게 보상으로 가요.` },
    en: { title: 'Booking cancelled', body: (a, x) => `Your booking for ${a} is cancelled. As it was within 24 hours, ${x} is refunded and the rest goes to your Mate.` },
    ja: { title: '予約をキャンセルしました', body: (a, x) => `${a} の予約をキャンセルしました。24時間以内のため ${x} が返金され、残りはMateへの補償になります。` },
    zh: { title: '预约已取消', body: (a, x) => `${a} 的预约已取消。因在24小时内取消，退款 ${x}，其余作为 Mate 的补偿。` },
    es: { title: 'Reserva cancelada', body: (a, x) => `Tu reserva para ${a} se canceló. Como fue dentro de las 24 horas, se reembolsan ${x} y el resto va a tu Mate.` },
  },
  client_full_mate: {
    ko: { title: '의뢰인이 예약을 취소했어요', body: a => `${a} 인스펙션은 취소됐어요. 가지 않으셔도 돼요.` },
    en: { title: 'The client cancelled', body: a => `The inspection at ${a} is cancelled. You don’t need to go.` },
    ja: { title: '依頼者が予約をキャンセルしました', body: a => `${a} の内見はキャンセルになりました。行かなくて大丈夫です。` },
    zh: { title: '委托人取消了预约', body: a => `${a} 的看房已取消，你不用去了。` },
    es: { title: 'El cliente canceló', body: a => `La inspección en ${a} se canceló. No necesitas ir.` },
  },
  client_late_mate: {
    ko: { title: '의뢰인이 예약을 취소했어요', body: (a, x) => `${a} 인스펙션은 취소됐어요. 24시간 안 취소라서 보상금 ${x}이 지급돼요.` },
    en: { title: 'The client cancelled', body: (a, x) => `The inspection at ${a} is cancelled. As it was within 24 hours, you’ll get ${x} for your time.` },
    ja: { title: '依頼者が予約をキャンセルしました', body: (a, x) => `${a} の内見はキャンセルになりました。24時間以内のため、補償として ${x} が支払われます。` },
    zh: { title: '委托人取消了预约', body: (a, x) => `${a} 的看房已取消。因在24小时内取消，你将获得补偿 ${x}。` },
    es: { title: 'El cliente canceló', body: (a, x) => `La inspección en ${a} se canceló. Como fue dentro de las 24 horas, recibirás ${x} por tu tiempo.` },
  },
  mate_client: {
    ko: { title: 'Mate가 예약을 취소했어요', body: a => `${a} 담당 Mate가 갈 수 없게 됐어요. 전액 환불돼요. 같은 집으로 다시 의뢰해 보세요.` },
    en: { title: 'Your Mate cancelled', body: a => `Your Mate can’t make it to ${a}. You’re fully refunded. You can post the request again.` },
    ja: { title: 'Mateが予約をキャンセルしました', body: a => `${a} の担当Mateが行けなくなりました。全額返金されます。もう一度依頼してみてくださいね。` },
    zh: { title: 'Mate 取消了预约', body: a => `${a} 的 Mate 无法前往，将全额退款。你可以重新发布委托。` },
    es: { title: 'Tu Mate canceló', body: a => `Tu Mate no puede ir a ${a}. Se te reembolsa todo. Puedes publicar la solicitud otra vez.` },
  },
  mate_mate: {
    ko: { title: '일감을 취소했어요', body: a => `${a} 일감을 취소했어요. 의뢰인에게 전액 환불돼요.` },
    en: { title: 'Job cancelled', body: a => `You cancelled the job at ${a}. The client is fully refunded.` },
    ja: { title: '依頼をキャンセルしました', body: a => `${a} の依頼をキャンセルしました。依頼者には全額返金されます。` },
    zh: { title: '已取消任务', body: a => `你已取消 ${a} 的任务，委托人将获得全额退款。` },
    es: { title: 'Trabajo cancelado', body: a => `Cancelaste el trabajo en ${a}. Se reembolsa todo al cliente.` },
  },
  no_show_client: {
    ko: { title: 'Mate가 오지 않아 환불해 드려요', body: a => `${a} 건은 전액 환불돼요. 불편을 드려 죄송해요.` },
    en: { title: 'Refunded: your Mate didn’t show', body: a => `${a} is fully refunded. Sorry about that.` },
    ja: { title: 'Mateが来なかったため返金します', body: a => `${a} は全額返金されます。ご迷惑をおかけしました。` },
    zh: { title: 'Mate 未到场，已为你退款', body: a => `${a} 将全额退款。抱歉给你带来不便。` },
    es: { title: 'Reembolso: tu Mate no llegó', body: a => `${a} se reembolsa por completo. Lo sentimos.` },
  },
  no_show_mate: {
    ko: { title: '노쇼로 처리됐어요', body: a => `${a} 인스펙션에 체크인하지 않아 의뢰인이 노쇼로 신고했어요. 의뢰인에게 전액 환불돼요.` },
    en: { title: 'Marked as a no-show', body: a => `You didn’t check in at ${a}, so the client reported a no-show and was fully refunded.` },
    ja: { title: 'ノーショーになりました', body: a => `${a} でチェックインがなかったため、依頼者がノーショーを報告し、全額返金されました。` },
    zh: { title: '已记为未到场', body: a => `你没有在 ${a} 签到，委托人报告了未到场，已全额退款。` },
    es: { title: 'Marcado como no presentado', body: a => `No hiciste check-in en ${a}, así que el cliente reportó que no llegaste y se le reembolsó todo.` },
  },
};

async function notify(userId: string | null, key: keyof typeof MSG, jobId: string, url: string, address: string, extra = '') {
  if (!userId) return;
  try {
    const { data: p } = await admin.from('profiles').select('lang').eq('id', userId).maybeSingle();
    const l = (['ko', 'ja', 'zh', 'es'] as const).find(x => x === p?.lang) ?? 'en';
    const m = MSG[key][l];
    await admin.from('notifications').insert({ user_id: userId, kind: 'booking_cancelled', job_id: jobId, title: m.title, body: m.body(address, extra), url });
  } catch (e) {
    console.warn('notify failed', e);
  }
}

/** 묶음권 쿠폰 예약이면 묶음권을 산 결제에서 환불해요 */
async function mainIntent(pay: Record<string, any>): Promise<string | null> {
  if (pay.coupon === 'credit' && pay.credit_id) {
    const { data: c } = await admin.from('credits').select('bundle_id').eq('id', pay.credit_id).maybeSingle();
    const { data: b } = c ? await admin.from('bundles').select('payment_intent_id').eq('id', c.bundle_id).maybeSingle() : { data: null };
    return b?.payment_intent_id ?? pay.payment_intent_id ?? null;
  }
  return pay.payment_intent_id ?? null;
}

/** 전액 환불 (카드는 Stripe 환불, 묶음권 쿠폰은 복구) */
async function refundAll(pay: Record<string, any>) {
  if (pay.coupon === 'credit') {
    if (pay.credit_id) {
      const { data: c } = await admin.from('credits').select('expires_at').eq('id', pay.credit_id).maybeSingle();
      const min = new Date(Date.now() + 30 * 86400e3);
      const exp = c?.expires_at && new Date(c.expires_at) > min ? c.expires_at : min.toISOString();
      const { error } = await admin.from('credits').update({ status: 'available', job_id: null, used_at: null, expires_at: exp }).eq('id', pay.credit_id);
      if (error) throw error;
    }
    if (pay.extra_payment_intent_id) {
      await stripe.refunds.create({ payment_intent: pay.extra_payment_intent_id }, { idempotencyKey: `cancel-refund-extra-${pay.id}` });
    }
    return pay.extra_payment_intent_id ? Number(pay.extra_cents ?? 0) : 0;
  }
  if (!pay.payment_intent_id) throw new Error('No Stripe payment to refund');
  await stripe.refunds.create({ payment_intent: pay.payment_intent_id }, { idempotencyKey: `cancel-refund-${pay.id}` });
  return pay.amount_cents as number;
}

const CLIENT_WHY = ['found_home', 'not_interested', 'self', 'agent_changed', 'schedule', 'mistake', 'other'];
const MATE_WHY = ['sick', 'schedule', 'far', 'agent', 'other'];

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { job_id, kind, why, note } = await req.json() as { job_id: string; kind: Kind; why?: string | null; note?: string | null };
  if (kind !== 'client' && kind !== 'mate' && kind !== 'no_show' && kind !== 'reschedule') throw new HttpError(400, 'Unknown kind');
  // 취소 이유 (2026-12-23 YC). 모르는 값은 버리고, 메모는 300자까지
  const okWhy = kind === 'mate' ? MATE_WHY : kind === 'client' ? CLIENT_WHY : [];
  const resched = kind === 'reschedule';
  const cancelWhy = why && okWhy.includes(why) ? why : null;
  const cancelNote = typeof note === 'string' && note.trim() ? note.trim().slice(0, 300) : null;

  const { data: job } = await admin.from('jobs')
    .select('id, status, requester_id, mate_id, address, suburb, inspect_date, inspect_time' + (resched ? ', resched_state, resched_at' : '')).eq('id', job_id).maybeSingle() as { data: Record<string, any> | null };
  if (!job) throw new HttpError(404, 'Job not found');
  const isClient = job.requester_id === user.id;
  const isMate = job.mate_id === user.id;
  if ((kind === 'mate' && !isMate) || (kind !== 'mate' && !isClient)) throw new HttpError(404, 'Job not found');
  if (job.status !== 'assigned') throw new HttpError(409, 'CANCEL_LOCKED');
  if (resched && job.resched_state !== 'declined') throw new HttpError(409, 'RESCHEDULE_NOT_DECLINED');

  const start = startOf(job.inspect_date, job.inspect_time);
  const now = Date.now();
  if (kind === 'no_show' && now < start + NO_SHOW_AFTER_MIN * 60e3) throw new HttpError(409, 'NO_SHOW_TOO_EARLY');
  // 일정 변경 취소는 '변경을 요청한 시각' 기준이에요 (Mate 답이 늦어도 의뢰인이 손해 보지 않게)
  const reschedAt = resched && job.resched_at ? Date.parse(job.resched_at) : now;
  const late = (kind === 'client' && start - now < LATE_HOURS * HOUR) || (resched && start - reschedAt < LATE_HOURS * HOUR);

  const { data: pay } = await admin.from('payments').select('*')
    .eq('job_id', job.id).in('status', ['held', 'release_pending']).maybeSingle();
  if (!pay) throw new HttpError(409, 'No held payment for this job');

  // 먼저 취소로 바꿔 두 번 처리되지 않게 해요 (체크인과 동시에 눌려도 한쪽만 성공)
  const reason = kind === 'client' || (resched && late) ? (late ? 'client_late' : 'client') : kind;
  const patchExtra = resched ? { resched_date: null, resched_time: null, resched_state: null, resched_at: null } : {};
  const { data: claimed } = await admin.from('jobs').update({ status: 'cancelled', cancel_reason: reason, cancelled_at: new Date().toISOString(), ...patchExtra })
    .eq('id', job.id).eq('status', 'assigned').select('id').maybeSingle();
  if (!claimed) throw new HttpError(409, 'CANCEL_LOCKED');

  const address = `${job.address}, ${job.suburb}`;
  let refundCents = 0;
  let mateCents = 0;
  try {
    if (!late) {
      refundCents = await refundAll(pay);
      await admin.from('payments').update({ status: 'refunded', updated_at: new Date().toISOString() }).eq('id', pay.id);
    } else {
      // 24시간 안 의뢰인 취소: 75% 환불. 남은 25%는 평소처럼 나눠요 (2027-01-02 YC)
      //  → Mate는 원래 받을 금액(결제 때 등급 수수료로 고정된 payout_cents)의 25%, 나머지는 Inspecto 운영 수수료
      //  예) A$69 실버(18%): 환불 A$51.75, Mate A$14.15 (원래 A$56.58의 25%)
      refundCents = Math.round(pay.amount_cents * CLIENT_REFUND);
      const keep = pay.amount_cents - refundCents;
      const extraIntent: string | null = pay.coupon === 'credit' && pay.extra_payment_intent_id ? pay.extra_payment_intent_id : null;
      const extraRefund = extraIntent ? Math.round(Number(pay.extra_cents ?? 0) * CLIENT_REFUND) : 0;
      const mainRefund = refundCents - extraRefund;
      // 묶음권 쿠폰 + 카드(추가 요금·부스트) 예약: 카드 결제에서 줄 몫과 묶음권 결제에서 줄 몫을 따로 계산해요
      const extraMate = extraIntent
        ? Math.min(Math.round(Number(pay.extra_payout_cents ?? 0) * (1 - CLIENT_REFUND)), Number(pay.extra_cents ?? 0) - extraRefund) : 0;
      const baseMate = Math.round((Number(pay.payout_cents ?? 0) - (extraIntent ? Number(pay.extra_payout_cents ?? 0) : 0)) * (1 - CLIENT_REFUND));
      // Mate 몫은 남은 25%를 넘지 않게
      mateCents = Math.max(0, Math.min(keep, baseMate + extraMate));
      const intent = await mainIntent(pay);
      if (!intent && mainRefund > 0) throw new Error('No Stripe payment to refund');
      await admin.from('payments').update({
        payout_cents: mateCents, fee_cents: keep - mateCents, ...(extraIntent ? { extra_payout_cents: extraMate } : {}), updated_at: new Date().toISOString(),
      }).eq('id', pay.id);
      if (mainRefund > 0) {
        await stripe.refunds.create({ payment_intent: intent!, amount: mainRefund, metadata: { job_id: job.id, reason: 'late cancel 75%' } },
          { idempotencyKey: `cancel-late-${pay.id}` });
      }
      if (extraIntent && extraRefund > 0) {
        await stripe.refunds.create({ payment_intent: extraIntent, amount: extraRefund, metadata: { job_id: job.id, reason: 'late cancel 75% (extras)' } },
          { idempotencyKey: `cancel-late-extra-${pay.id}` });
      }
    }
  } catch (e) {
    // 환불이 실패하면 예약을 되살려요
    await admin.from('payments').update({ payout_cents: pay.payout_cents, fee_cents: pay.fee_cents, extra_payout_cents: pay.extra_payout_cents ?? 0 }).eq('id', pay.id);
    await admin.from('jobs').update({ status: 'assigned', cancel_reason: null, cancelled_at: null }).eq('id', job.id).eq('status', 'cancelled');
    throw e;
  }

  // 취소 이유 기록 (관리자만 봐요). 표가 아직 없어도 취소는 그대로 진행해요
  if (kind !== 'no_show') {
    const { error } = await admin.from('cancel_feedback').upsert({
      job_id: job.id, user_id: user.id, role: resched ? 'client' : kind, why: resched ? 'schedule' : cancelWhy, note: resched ? `Mate could not make the new time${late ? ' (asked within 24h: 75% refund)' : ''}` : cancelNote,
    });
    if (error) console.error('cancel_feedback insert failed', error.message);
  }

  // Mate 보상 지급 (정산 계정이 준비 안 됐으면 준비되면 자동 지급)
  if (late) {
    try { await releaseToMate(pay.id); } catch (e) { console.error('late-cancel payout failed', e); }
  }

  if (kind === 'client' || resched) {
    await notify(job.requester_id, late ? 'client_late_client' : 'client_full_client', job.id, `/job/${job.id}`, address, aud(refundCents));
    await notify(job.mate_id, late ? 'client_late_mate' : 'client_full_mate', job.id, `/task/${job.id}`, address, aud(mateCents));
  } else if (kind === 'mate') {
    await notify(job.requester_id, 'mate_client', job.id, `/job/${job.id}`, address);
    await notify(job.mate_id, 'mate_mate', job.id, `/task/${job.id}`, address);
  } else {
    await notify(job.requester_id, 'no_show_client', job.id, `/job/${job.id}`, address);
    await notify(job.mate_id, 'no_show_mate', job.id, `/task/${job.id}`, address);
  }
  return json({ status: 'cancelled', reason, refund_cents: refundCents, mate_cents: mateCents });
}));
