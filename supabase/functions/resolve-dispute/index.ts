// 관리자: 의뢰인의 문제 제기를 검토한 뒤 처리합니다. (관리자 화면 → 문제 제기)
// 요청: { job_id, action: 'release' | 'partial' | 'refund', pct?: 25 | 50, note? }
//  - release: 문제 없음(또는 보완됨) → 의뢰 완료 + Mate에게 80% 지급 (의뢰인의 "결제 확정"과 같음)
//  - partial: 결제 금액의 pct%를 의뢰인에게 환불, Mate는 남은 금액의 80% → 의뢰 완료
//             묶음권 쿠폰 예약은 쿠폰 1장 값의 pct%를 묶음권 결제 카드로 환불 (쿠폰은 사용 처리)
//  - refund : 심각한 경우(노쇼 등)만. 전액 환불 (카드 결제는 Stripe 환불, 묶음권 쿠폰은 쿠폰 복구) → 의뢰 취소
// 보완 요청은 앱이 DB 함수 admin_request_fix 로 직접 합니다.
import { admin, completeAndRelease, handler, HttpError, json, requireUser, stripe } from '../_shared/common.ts';

type Action = 'release' | 'partial' | 'refund';
const PCTS = [25, 50];
const aud = (c: number) => `A$${(c / 100).toFixed(2).replace(/\.00$/, '')}`;

type L = 'ko' | 'en' | 'ja' | 'zh' | 'es';
const MSG: Record<string, Record<L, { title: string; body: (a: string, x?: string) => string }>> = {
  partial_client: {
    ko: { title: '일부 환불이 진행됐어요', body: (a, x) => `${a} 건은 검토 결과 ${x}을 환불해 드려요. 카드 환불은 영업일 기준 5~10일 걸릴 수 있어요.` },
    en: { title: 'You have been partly refunded', body: (a, x) => `After review, ${x} was refunded for ${a}. Card refunds can take 5–10 business days.` },
    ja: { title: '一部返金されました', body: (a, x) => `確認の結果、${a} について ${x} を返金しました。カードへの返金には5〜10営業日かかる場合があります。` },
    zh: { title: '已部分退款', body: (a, x) => `经审核,${a} 已退款 ${x}。退回银行卡可能需要5–10个工作日。` },
    es: { title: 'Se te reembolsó una parte', body: (a, x) => `Tras la revisión, se reembolsaron ${x} por ${a}. Los reembolsos a tarjeta pueden tardar 5–10 días hábiles.` },
  },
  partial_mate: {
    ko: { title: '문제 제기 결과: 일부 환불', body: (a, x) => `${a} 건은 검토 결과 일부가 의뢰인에게 환불되고 ${x}이 지급돼요.` },
    en: { title: 'Dispute outcome: partial refund', body: (a, x) => `After review, part of ${a} was refunded to the client. Your payout is ${x}.` },
    ja: { title: '問題報告の結果: 一部返金', body: (a, x) => `確認の結果、${a} の一部が依頼者に返金されました。あなたへの支払いは ${x} です。` },
    zh: { title: '问题处理结果:部分退款', body: (a, x) => `经审核,${a} 的部分款项已退给委托人。您的收入为 ${x}。` },
    es: { title: 'Resultado de la disputa: reembolso parcial', body: (a, x) => `Tras la revisión, parte de ${a} se reembolsó al cliente. Tu pago es de ${x}.` },
  },
  release_client: {
    ko: { title: '문제 제기 검토가 끝났어요', body: a => `${a} 건은 검토 결과 Mate에게 지급됐어요.` },
    en: { title: 'Your dispute was reviewed', body: a => `After review, payment for ${a} was released to the Mate.` },
    ja: { title: '問題報告の確認が終わりました', body: a => `確認の結果、${a} の支払いはMateに送られました。` },
    zh: { title: '您的问题已审核', body: a => `经审核,${a} 的款项已支付给 Mate。` },
    es: { title: 'Revisamos tu disputa', body: a => `Tras la revisión, el pago de ${a} se liberó al Mate.` },
  },
  refund_client: {
    ko: { title: '환불이 진행됐어요', body: a => `${a} 건은 검토 결과 전액 환불돼요. 카드 환불은 영업일 기준 5~10일 걸릴 수 있어요.` },
    en: { title: 'You have been refunded', body: a => `After review, ${a} was fully refunded. Card refunds can take 5–10 business days.` },
    ja: { title: '返金されました', body: a => `確認の結果、${a} は全額返金されます。カードへの返金には5〜10営業日かかる場合があります。` },
    zh: { title: '已退款', body: a => `经审核,${a} 已全额退款。退回银行卡可能需要5–10个工作日。` },
    es: { title: 'Se te reembolsó', body: a => `Tras la revisión, ${a} se reembolsó por completo. Los reembolsos a tarjeta pueden tardar 5–10 días hábiles.` },
  },
  refund_mate: {
    ko: { title: '문제 제기 결과: 환불', body: a => `${a} 건은 검토 결과 의뢰인에게 환불돼 정산되지 않아요.` },
    en: { title: 'Dispute outcome: refunded', body: a => `After review, ${a} was refunded to the client, so there is no payout.` },
    ja: { title: '問題報告の結果: 返金', body: a => `確認の結果、${a} は依頼者に返金されたため、報酬はありません。` },
    zh: { title: '问题处理结果:已退款', body: a => `经审核,${a} 已退款给委托人,因此没有收入。` },
    es: { title: 'Resultado de la disputa: reembolsado', body: a => `Tras la revisión, ${a} se reembolsó al cliente, así que no hay pago.` },
  },
};

async function notify(userId: string | null, key: keyof typeof MSG, jobId: string, url: string, address: string, extra?: string) {
  if (!userId) return;
  try {
    const { data: p } = await admin.from('profiles').select('lang').eq('id', userId).maybeSingle();
    const l = (['ko', 'ja', 'zh', 'es'] as const).find(x => x === p?.lang) ?? 'en';
    const m = MSG[key][l];
    await admin.from('notifications').insert({ user_id: userId, kind: key, job_id: jobId, title: m.title, body: m.body(address, extra), url });
  } catch (e) {
    console.warn('notify failed', e);
  }
}

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { data: me } = await admin.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
  if (!me?.is_admin) throw new HttpError(403, 'Admin only');

  const { job_id, action, note, pct } = await req.json() as { job_id: string; action: Action; note?: string; pct?: number };
  if (action !== 'release' && action !== 'refund' && action !== 'partial') throw new HttpError(400, 'Unknown action');
  if (action === 'partial' && !PCTS.includes(Number(pct))) throw new HttpError(400, 'pct must be 25 or 50');

  const { data: job } = await admin.from('jobs').select('id, status, requester_id, mate_id, address, suburb').eq('id', job_id).maybeSingle();
  if (!job) throw new HttpError(404, 'Job not found');
  if (job.status !== 'disputed') throw new HttpError(409, 'This dispute is already resolved');
  const address = `${job.address}, ${job.suburb}`;
  const adminNote = typeof note === 'string' ? note.slice(0, 2000) : '';

  if (action === 'release') {
    const p = await completeAndRelease(job.id, 'disputed');
    await admin.from('disputes').update({ status: 'released', refund_pct: 0, refund_cents: 0, admin_note: adminNote, resolved_at: new Date().toISOString() }).eq('job_id', job.id);
    // Mate에게는 상태 변경 트리거가 "정산이 확정됐어요"를 보내요.
    await notify(job.requester_id, 'release_client', job.id, `/job/${job.id}`, address);
    return json({ status: 'released', payment: p.status });
  }

  if (action === 'partial') {
    const share = Number(pct) / 100;
    const { data: pay } = await admin.from('payments').select('*')
      .eq('job_id', job.id).in('status', ['held', 'release_pending']).maybeSingle();
    if (!pay) throw new HttpError(409, 'No held payment for this job (already paid out?)');

    // 묶음권 쿠폰 예약은 묶음권을 산 결제에서 환불
    let intent: string | null = pay.payment_intent_id;
    if (pay.coupon === 'credit' && pay.credit_id) {
      const { data: c } = await admin.from('credits').select('bundle_id').eq('id', pay.credit_id).maybeSingle();
      const { data: b } = c ? await admin.from('bundles').select('payment_intent_id').eq('id', c.bundle_id).maybeSingle() : { data: null };
      intent = b?.payment_intent_id ?? intent;
    }
    if (!intent) throw new HttpError(409, 'No Stripe payment to refund');
    const refundCents = Math.round(pay.amount_cents * share);
    const payoutCents = Math.round(pay.payout_cents * (1 - share));
    // 묶음권 쿠폰 + 카드(추가 요금·부스트) 예약: 카드로 낸 추가 금액도 같은 비율로 그 카드에 환불해요
    const extraIntent: string | null = pay.coupon === 'credit' && pay.extra_payment_intent_id ? pay.extra_payment_intent_id : null;
    const extraRefund = extraIntent ? Math.round(Number(pay.extra_cents ?? 0) * share) : 0;
    const mainRefund = refundCents - extraRefund;
    const extraPayout = Math.round(Number(pay.extra_payout_cents ?? 0) * (1 - share));

    // 먼저 Mate 지급액을 줄이고(남은 금액 기준), 환불한 뒤 지급
    await admin.from('payments').update({
      payout_cents: payoutCents, fee_cents: pay.amount_cents - refundCents - payoutCents,
      ...(extraIntent ? { extra_payout_cents: extraPayout } : {}), updated_at: new Date().toISOString(),
    }).eq('id', pay.id);
    try {
      if (mainRefund > 0) {
        await stripe.refunds.create({ payment_intent: intent, amount: mainRefund, metadata: { job_id: job.id, reason: `dispute ${pct}%` } },
          { idempotencyKey: `dispute-partial-${pay.id}` });
      }
      if (extraIntent && extraRefund > 0) {
        await stripe.refunds.create({ payment_intent: extraIntent, amount: extraRefund, metadata: { job_id: job.id, reason: `dispute ${pct}% (extras)` } },
          { idempotencyKey: `dispute-partial-extra-${pay.id}` });
      }
    } catch (e) {
      await admin.from('payments').update({ payout_cents: pay.payout_cents, fee_cents: pay.fee_cents, ...(extraIntent ? { extra_payout_cents: pay.extra_payout_cents } : {}) }).eq('id', pay.id);
      throw e;
    }
    await admin.from('disputes').update({
      status: 'partial', refund_pct: Number(pct), refund_cents: refundCents, admin_note: adminNote, resolved_at: new Date().toISOString(),
    }).eq('job_id', job.id);
    const p = await completeAndRelease(job.id, 'disputed');
    await notify(job.requester_id, 'partial_client', job.id, `/job/${job.id}`, address, aud(refundCents));
    await notify(job.mate_id, 'partial_mate', job.id, `/task/${job.id}`, address, aud(payoutCents));
    return json({ status: 'partial', refund_cents: refundCents, payout_cents: payoutCents, payment: p.status });
  }

  // 전액 환불: 보관 중인 결제 찾기
  const { data: pay } = await admin.from('payments').select('*')
    .eq('job_id', job.id).in('status', ['held', 'release_pending']).maybeSingle();
  if (!pay) throw new HttpError(409, 'No held payment for this job (already paid out?)');

  // 먼저 의뢰를 취소로 바꿔 두 번 처리되지 않게 해요.
  const { data: claimed } = await admin.from('jobs').update({ status: 'cancelled' })
    .eq('id', job.id).eq('status', 'disputed').select('id').maybeSingle();
  if (!claimed) throw new HttpError(409, 'This dispute is already resolved');

  try {
    if (pay.coupon === 'credit') {
      // 묶음권 쿠폰으로 예약한 건: 쿠폰을 돌려줘요 (유효기간이 지났으면 30일 연장)
      if (pay.credit_id) {
        const { data: c } = await admin.from('credits').select('expires_at').eq('id', pay.credit_id).maybeSingle();
        const min = new Date(Date.now() + 30 * 86400e3);
        const exp = c?.expires_at && new Date(c.expires_at) > min ? c.expires_at : min.toISOString();
        const { error } = await admin.from('credits').update({ status: 'available', job_id: null, used_at: null, expires_at: exp }).eq('id', pay.credit_id);
        if (error) throw error;
      }
      // 추가 요금·부스트를 카드로 냈으면 그 카드 결제는 전액 환불
      if (pay.extra_payment_intent_id) {
        await stripe.refunds.create({ payment_intent: pay.extra_payment_intent_id }, { idempotencyKey: `dispute-refund-extra-${pay.id}` });
      }
    } else if (pay.payment_intent_id) {
      await stripe.refunds.create({ payment_intent: pay.payment_intent_id }, { idempotencyKey: `dispute-refund-${pay.id}` });
    } else {
      throw new Error('No Stripe payment to refund');
    }
  } catch (e) {
    // 환불이 실패하면 다시 '검토 중'으로 되돌려요.
    await admin.from('jobs').update({ status: 'disputed' }).eq('id', job.id).eq('status', 'cancelled');
    throw e;
  }

  await admin.from('payments').update({ status: 'refunded', updated_at: new Date().toISOString() }).eq('id', pay.id);
  await admin.from('disputes').update({ status: 'refunded', refund_pct: 100, refund_cents: pay.coupon === 'credit' ? Number(pay.extra_payment_intent_id ? pay.extra_cents ?? 0 : 0) : pay.amount_cents, admin_note: adminNote, resolved_at: new Date().toISOString() }).eq('job_id', job.id);
  await notify(job.requester_id, 'refund_client', job.id, `/job/${job.id}`, address);
  await notify(job.mate_id, 'refund_mate', job.id, `/task/${job.id}`, address);
  return json({ status: 'refunded' });
}));
