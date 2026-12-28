// 관리자: Mate의 "중개인이 입장·촬영을 거부했어요" 신고를 검토합니다. (관리자 화면 → 중개인 거부 신고)
// 요청: { job_id, action: 'approve' | 'reject' | 'retry_payout', agent_confirmed?, note? }
//  - approve 촬영만 거부 : 의뢰인에게 25% 환불, Mate 몫도 25% 줄여요. 의뢰는 그대로 진행(리포트 확인 뒤 지급).
//  - approve 입장 거부  : 의뢰인 전액 환불(묶음권은 쿠폰 복구) + 의뢰 취소(agent_refused, 노쇼 벌점 없음)
//                         + Mate에게 서비스 가격의 50%를 Inspecto 잔액에서 지급 (Inspecto 부담)
//                         의뢰인이나 Mate가 최근 90일 안에 입장 거부 보상을 이미 받았으면 agent_confirmed(중개인 확인)가 있어야 해요.
//  - reject             : 승인하지 않음. 의뢰는 그대로 (Mate는 리포트를 계속 쓸 수 있어요)
//  - retry_payout       : 입장 거부 보상 지급이 실패했거나 정산 계정이 준비 안 돼 기다리던 것을 다시 시도
import { admin, handler, HttpError, json, requireUser, stripe } from '../_shared/common.ts';

type Action = 'approve' | 'reject' | 'retry_payout';
const FILMING_REFUND = 0.25;   // 촬영만 거부: 의뢰인 25% 환불
const ENTRY_MATE_SHARE = 0.5;  // 입장 거부: Mate에게 서비스 가격의 50%
const WINDOW_DAYS = 90;
const aud = (c: number) => `A$${(c / 100).toFixed(2).replace(/\.00$/, '')}`;

type L = 'ko' | 'en' | 'ja' | 'zh' | 'es';
type Msg = Record<L, { title: string; body: (a: string, x: string) => string }>;
const MSG: Record<string, Msg> = {
  filming_client: {
    ko: { title: '촬영 거부로 일부 환불해 드려요', body: (a, x) => `${a} 건은 중개인이 촬영을 거부해서 ${x}을 환불해 드려요. 리포트는 체크리스트와 메모로 받아요.` },
    en: { title: 'Partly refunded: filming refused', body: (a, x) => `The agent didn’t allow filming at ${a}, so ${x} is refunded. Your report comes with the checklist and notes.` },
    ja: { title: '撮影拒否のため一部返金します', body: (a, x) => `${a} で不動産会社が撮影を断ったため、${x} を返金します。レポートはチェックリストとメモでお届けします。` },
    zh: { title: '因拒绝拍摄，部分退款', body: (a, x) => `${a} 的中介不允许拍摄，已退款 ${x}。报告将以清单和备注的形式提供。` },
    es: { title: 'Reembolso parcial: no se permitió grabar', body: (a, x) => `El agente no permitió grabar en ${a}, así que se reembolsan ${x}. Tu informe llega con la lista y las notas.` },
  },
  filming_mate: {
    ko: { title: '촬영 거부 신고가 승인됐어요', body: (a, x) => `${a} 건은 체크리스트와 메모로 리포트를 마무리해 주세요. 리포트 확인 뒤 ${x}이 지급돼요.` },
    en: { title: 'Filming refusal approved', body: (a, x) => `Finish the report for ${a} with the checklist and notes. You’ll get ${x} once it’s confirmed.` },
    ja: { title: '撮影拒否の報告が承認されました', body: (a, x) => `${a} のレポートはチェックリストとメモで仕上げてください。確認後に ${x} が支払われます。` },
    zh: { title: '拒绝拍摄的报告已通过', body: (a, x) => `请用清单和备注完成 ${a} 的报告。确认后你将获得 ${x}。` },
    es: { title: 'Se aprobó el reporte de grabación', body: (a, x) => `Termina el informe de ${a} con la lista y las notas. Recibirás ${x} cuando se confirme.` },
  },
  entry_client: {
    ko: { title: '입장 거부로 전액 환불해 드려요', body: a => `${a} 건은 중개인이 Mate의 입장을 거부해서 전액 환불돼요. 카드 환불은 영업일 기준 5~10일 걸릴 수 있어요.` },
    en: { title: 'Fully refunded: entry refused', body: a => `The agent didn’t let your Mate into ${a}, so you’re fully refunded. Card refunds can take 5–10 business days.` },
    ja: { title: '入室拒否のため全額返金します', body: a => `${a} で不動産会社がMateの入室を断ったため、全額返金されます。カードへの返金には5〜10営業日かかる場合があります。` },
    zh: { title: '因拒绝进入，全额退款', body: a => `${a} 的中介没有让 Mate 进入，将全额退款。退回银行卡可能需要5–10个工作日。` },
    es: { title: 'Reembolso total: no dejaron entrar', body: a => `El agente no dejó entrar a tu Mate en ${a}, así que se te reembolsa todo. Los reembolsos a tarjeta pueden tardar 5–10 días hábiles.` },
  },
  entry_mate: {
    ko: { title: '입장 거부 신고가 승인됐어요', body: (a, x) => `${a} 건은 취소되고, 헛걸음 보상으로 ${x}이 지급돼요. 노쇼 기록에는 남지 않아요.` },
    en: { title: 'Entry refusal approved', body: (a, x) => `${a} is cancelled and you’ll get ${x} for your trip. It doesn’t count as a no-show.` },
    ja: { title: '入室拒否の報告が承認されました', body: (a, x) => `${a} はキャンセルとなり、移動の補償として ${x} が支払われます。ノーショーにはなりません。` },
    zh: { title: '拒绝进入的报告已通过', body: (a, x) => `${a} 已取消，你将获得 ${x} 作为路程补偿。不算未到场。` },
    es: { title: 'Se aprobó el reporte de entrada', body: (a, x) => `${a} se canceló y recibirás ${x} por el viaje. No cuenta como no presentado.` },
  },
  reject_client: {
    ko: { title: '중개인 거부 신고 검토가 끝났어요', body: a => `${a} 건은 확인 결과 환불 대상이 아니에요. 의뢰는 그대로 진행돼요.` },
    en: { title: 'Agent refusal reviewed', body: a => `After review, ${a} isn’t eligible for a refund. The booking carries on as normal.` },
    ja: { title: '拒否報告の確認が終わりました', body: a => `確認の結果、${a} は返金の対象外です。依頼はそのまま進みます。` },
    zh: { title: '中介拒绝报告已审核', body: a => `经审核，${a} 不符合退款条件，委托照常进行。` },
    es: { title: 'Revisamos el reporte del agente', body: a => `Tras la revisión, ${a} no tiene reembolso. La reserva sigue como siempre.` },
  },
  reject_mate: {
    ko: { title: '중개인 거부 신고가 승인되지 않았어요', body: a => `${a} 건은 리포트를 계속 써 주세요. 궁금한 점은 hello@inspectorentals.com.au로 문의해 주세요.` },
    en: { title: 'Agent refusal not approved', body: a => `Please carry on with the report for ${a}. Questions? hello@inspectorentals.com.au` },
    ja: { title: '拒否報告は承認されませんでした', body: a => `${a} のレポートを続けてください。ご質問は hello@inspectorentals.com.au まで。` },
    zh: { title: '中介拒绝报告未通过', body: a => `请继续完成 ${a} 的报告。有问题请联系 hello@inspectorentals.com.au` },
    es: { title: 'No se aprobó el reporte', body: a => `Sigue con el informe de ${a}. ¿Dudas? hello@inspectorentals.com.au` },
  },
};

async function notify(userId: string | null, key: keyof typeof MSG, jobId: string, url: string, address: string, extra = '') {
  if (!userId) return;
  try {
    const { data: p } = await admin.from('profiles').select('lang').eq('id', userId).maybeSingle();
    const l = (['ko', 'ja', 'zh', 'es'] as const).find(x => x === p?.lang) ?? 'en';
    const m = MSG[key][l];
    await admin.from('notifications').insert({ user_id: userId, kind: 'agent_refusal_' + key, job_id: jobId, title: m.title, body: m.body(address, extra), url });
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

/** 전액 환불 (카드는 Stripe 환불, 묶음권 쿠폰은 복구). 돌려준 카드 금액(센트) */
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
      await stripe.refunds.create({ payment_intent: pay.extra_payment_intent_id }, { idempotencyKey: `refusal-refund-extra-${pay.id}` });
    }
    return pay.extra_payment_intent_id ? Number(pay.extra_cents ?? 0) : 0;
  }
  if (!pay.payment_intent_id) throw new Error('No Stripe payment to refund');
  await stripe.refunds.create({ payment_intent: pay.payment_intent_id }, { idempotencyKey: `refusal-refund-${pay.id}` });
  return pay.amount_cents as number;
}

/**
 * 입장 거부 보상: Inspecto 잔액에서 Mate에게 보내요 (원 결제는 전액 환불돼서 거기서는 못 보내요).
 * 정산 계정이 준비 안 됐으면 pending, Stripe 잔액이 부족하거나 오류면 failed (관리자 화면에서 다시 시도).
 */
async function payCompensation(jobId: string, mateId: string, cents: number) {
  const { data: acct } = await admin.from('mate_payout_accounts').select('stripe_account_id, payouts_enabled').eq('mate_id', mateId).maybeSingle();
  if (!acct?.payouts_enabled) {
    await admin.from('agent_refusals').update({ comp_status: 'pending', comp_error: 'Mate payout account not ready' }).eq('job_id', jobId);
    return 'pending' as const;
  }
  try {
    const t = await stripe.transfers.create({
      amount: cents, currency: 'aud', destination: acct.stripe_account_id, transfer_group: jobId,
      description: 'Inspecto: agent refused entry', metadata: { job_id: jobId, kind: 'agent_refused_entry' },
    }, { idempotencyKey: `refusal-comp-${jobId}` });
    await admin.from('agent_refusals').update({ comp_status: 'paid', comp_transfer_id: t.id, comp_error: null }).eq('job_id', jobId);
    return 'paid' as const;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('compensation transfer failed', msg);
    await admin.from('agent_refusals').update({ comp_status: 'failed', comp_error: msg.slice(0, 500) }).eq('job_id', jobId);
    return 'failed' as const;
  }
}

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { data: me } = await admin.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
  if (!me?.is_admin) throw new HttpError(403, 'Admin only');

  const { job_id, action, note, agent_confirmed } = await req.json() as { job_id: string; action: Action; note?: string; agent_confirmed?: boolean };
  if (action !== 'approve' && action !== 'reject' && action !== 'retry_payout') throw new HttpError(400, 'Unknown action');
  const adminNote = typeof note === 'string' ? note.trim().slice(0, 2000) : '';

  // 읽기 오류(권한 등)를 "없음"으로 숨기지 않고 그대로 보여 줘요
  const { data: r, error: rErr } = await admin.from('agent_refusals').select('*').eq('job_id', job_id).maybeSingle();
  if (rErr) throw new HttpError(500, `agent_refusals: ${rErr.message}`);
  if (!r) throw new HttpError(404, 'Refusal not found');
  const { data: job, error: jErr } = await admin.from('jobs').select('id, status, requester_id, mate_id, address, suburb, price_cents').eq('id', job_id).maybeSingle();
  if (jErr) throw new HttpError(500, `jobs: ${jErr.message}`);
  if (!job) throw new HttpError(404, 'Job not found');
  const address = `${job.address}, ${job.suburb}`;

  if (action === 'retry_payout') {
    if (r.kind !== 'entry' || r.status !== 'approved' || !['pending', 'failed'].includes(r.comp_status)) throw new HttpError(409, 'Nothing to retry');
    const comp = await payCompensation(job.id, r.mate_id, r.mate_cents ?? 0);
    return json({ status: 'approved', comp_status: comp });
  }

  if (r.status !== 'pending') throw new HttpError(409, 'Already reviewed');

  if (action === 'reject') {
    const { data: claimed } = await admin.from('agent_refusals')
      .update({ status: 'rejected', admin_note: adminNote, agent_confirmed: !!agent_confirmed, resolved_at: new Date().toISOString() })
      .eq('job_id', job.id).eq('status', 'pending').select('job_id').maybeSingle();
    if (!claimed) throw new HttpError(409, 'Already reviewed');
    await notify(job.requester_id, 'reject_client', job.id, `/job/${job.id}`, address);
    await notify(job.mate_id, 'reject_mate', job.id, `/task/${job.id}`, address);
    return json({ status: 'rejected' });
  }

  // 승인: 보관 중인 결제 찾기
  const { data: pay } = await admin.from('payments').select('*')
    .eq('job_id', job.id).in('status', ['held', 'release_pending']).maybeSingle();
  if (!pay) throw new HttpError(409, 'No held payment for this job (already paid out?)');

  if (r.kind === 'filming') {
    if (!['checked_in', 'reported'].includes(job.status)) throw new HttpError(409, `Job is ${job.status}`);
    const refundCents = Math.round(pay.amount_cents * FILMING_REFUND);
    const payoutCents = Math.round(pay.payout_cents * (1 - FILMING_REFUND)); // Mate 몫(결제 때 고정)도 25% 줄여요
    const extraIntent: string | null = pay.coupon === 'credit' && pay.extra_payment_intent_id ? pay.extra_payment_intent_id : null;
    const extraRefund = extraIntent ? Math.round(Number(pay.extra_cents ?? 0) * FILMING_REFUND) : 0;
    const mainRefund = refundCents - extraRefund;
    const extraPayout = Math.round(Number(pay.extra_payout_cents ?? 0) * (1 - FILMING_REFUND));
    const intent = await mainIntent(pay);
    if (!intent && mainRefund > 0) throw new HttpError(409, 'No Stripe payment to refund');

    const { data: claimed } = await admin.from('agent_refusals')
      .update({ status: 'approved', admin_note: adminNote, agent_confirmed: !!agent_confirmed, refund_cents: refundCents, mate_cents: payoutCents, resolved_at: new Date().toISOString() })
      .eq('job_id', job.id).eq('status', 'pending').select('job_id').maybeSingle();
    if (!claimed) throw new HttpError(409, 'Already reviewed');
    await admin.from('payments').update({
      payout_cents: payoutCents, fee_cents: pay.amount_cents - refundCents - payoutCents,
      ...(extraIntent ? { extra_payout_cents: extraPayout } : {}), updated_at: new Date().toISOString(),
    }).eq('id', pay.id);
    try {
      if (mainRefund > 0) {
        await stripe.refunds.create({ payment_intent: intent!, amount: mainRefund, metadata: { job_id: job.id, reason: 'agent refused filming 25%' } },
          { idempotencyKey: `refusal-filming-${pay.id}` });
      }
      if (extraIntent && extraRefund > 0) {
        await stripe.refunds.create({ payment_intent: extraIntent, amount: extraRefund, metadata: { job_id: job.id, reason: 'agent refused filming 25% (extras)' } },
          { idempotencyKey: `refusal-filming-extra-${pay.id}` });
      }
    } catch (e) {
      await admin.from('payments').update({ payout_cents: pay.payout_cents, fee_cents: pay.fee_cents, ...(extraIntent ? { extra_payout_cents: pay.extra_payout_cents } : {}) }).eq('id', pay.id);
      await admin.from('agent_refusals').update({ status: 'pending', refund_cents: null, mate_cents: null, resolved_at: null }).eq('job_id', job.id);
      throw e;
    }
    await notify(job.requester_id, 'filming_client', job.id, `/job/${job.id}`, address, aud(refundCents));
    await notify(job.mate_id, 'filming_mate', job.id, `/task/${job.id}`, address, aud(payoutCents));
    return json({ status: 'approved', refund_cents: refundCents, mate_cents: payoutCents });
  }

  // 입장 거부. 90일 안에 이미 보상받은(또는 검토 중인) 입장 거부가 있으면 중개인 확인이 필요해요
  const since = new Date(new Date(r.created_at).getTime() - WINDOW_DAYS * 86400e3).toISOString();
  const recent = async (col: 'requester_id' | 'mate_id', id: string) => {
    const { count } = await admin.from('agent_refusals').select('job_id', { count: 'exact', head: true })
      .eq(col, id).eq('kind', 'entry').in('status', ['pending', 'approved']).neq('job_id', job.id).gt('created_at', since);
    return count ?? 0;
  };
  const repeat = (await recent('requester_id', r.requester_id)) + (await recent('mate_id', r.mate_id)) > 0;
  if (repeat && !agent_confirmed) throw new HttpError(409, 'AGENT_CONFIRM_REQUIRED');
  if (job.status !== 'checked_in') throw new HttpError(409, `Job is ${job.status}`);

  const mateCents = Math.round(Number(job.price_cents ?? 0) * ENTRY_MATE_SHARE);
  // 먼저 의뢰를 취소로 바꿔 두 번 처리되지 않게 해요 (취소 이유 agent_refused는 노쇼 벌점이 없어요)
  const { data: claimedJob } = await admin.from('jobs').update({ status: 'cancelled', cancel_reason: 'agent_refused', cancelled_at: new Date().toISOString() })
    .eq('id', job.id).eq('status', 'checked_in').select('id').maybeSingle();
  if (!claimedJob) throw new HttpError(409, 'Job changed, please refresh');
  let refundCents = 0;
  try {
    refundCents = await refundAll(pay);
  } catch (e) {
    await admin.from('jobs').update({ status: 'checked_in', cancel_reason: null, cancelled_at: null }).eq('id', job.id).eq('status', 'cancelled');
    throw e;
  }
  await admin.from('payments').update({ status: 'refunded', updated_at: new Date().toISOString() }).eq('id', pay.id);
  await admin.from('agent_refusals').update({
    status: 'approved', admin_note: adminNote, agent_confirmed: !!agent_confirmed, refund_cents: refundCents, mate_cents: mateCents, resolved_at: new Date().toISOString(),
  }).eq('job_id', job.id);
  const comp = mateCents > 0 ? await payCompensation(job.id, r.mate_id, mateCents) : 'none';

  await notify(job.requester_id, 'entry_client', job.id, `/job/${job.id}`, address);
  await notify(job.mate_id, 'entry_mate', job.id, `/task/${job.id}`, address, aud(mateCents));
  return json({ status: 'approved', refund_cents: refundCents, mate_cents: mateCents, comp_status: comp });
}));
