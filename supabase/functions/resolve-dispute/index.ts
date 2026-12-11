// 관리자: 의뢰인의 문제 제기를 검토한 뒤 처리합니다. (관리자 화면 → 문제 제기)
// 요청: { job_id, action: 'release' | 'refund', note? }
//  - release: 문제 없음 → 의뢰 완료 + Mate에게 80% 지급 (의뢰인의 "결제 확정"과 같음)
//  - refund : 의뢰인에게 전액 환불 (카드 결제는 Stripe 환불, 묶음권 쿠폰은 쿠폰 복구) → 의뢰 취소
// 부분 환불이 필요하면 Stripe 대시보드에서 직접 하세요.
import { admin, completeAndRelease, handler, HttpError, json, requireUser, stripe } from '../_shared/common.ts';

type Action = 'release' | 'refund';

const MSG: Record<string, Record<'ko' | 'en', { title: string; body: (a: string) => string }>> = {
  release_client: {
    ko: { title: '문제 제기 검토가 끝났어요', body: a => `${a} 건은 검토 결과 Mate에게 지급됐어요.` },
    en: { title: 'Your dispute was reviewed', body: a => `After review, payment for ${a} was released to the Mate.` },
  },
  refund_client: {
    ko: { title: '환불이 진행됐어요', body: a => `${a} 건은 검토 결과 전액 환불돼요. 카드 환불은 영업일 기준 5~10일 걸릴 수 있어요.` },
    en: { title: 'You have been refunded', body: a => `After review, ${a} was fully refunded. Card refunds can take 5–10 business days.` },
  },
  refund_mate: {
    ko: { title: '문제 제기 결과: 환불', body: a => `${a} 건은 검토 결과 의뢰인에게 환불돼 정산되지 않아요.` },
    en: { title: 'Dispute outcome: refunded', body: a => `After review, ${a} was refunded to the client, so there is no payout.` },
  },
};

async function notify(userId: string | null, key: keyof typeof MSG, jobId: string, url: string, address: string) {
  if (!userId) return;
  try {
    const { data: p } = await admin.from('profiles').select('lang').eq('id', userId).maybeSingle();
    const m = MSG[key][p?.lang === 'ko' ? 'ko' : 'en'];
    await admin.from('notifications').insert({ user_id: userId, kind: key, job_id: jobId, title: m.title, body: m.body(address), url });
  } catch (e) {
    console.warn('notify failed', e);
  }
}

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { data: me } = await admin.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
  if (!me?.is_admin) throw new HttpError(403, 'Admin only');

  const { job_id, action, note } = await req.json() as { job_id: string; action: Action; note?: string };
  if (action !== 'release' && action !== 'refund') throw new HttpError(400, 'Unknown action');

  const { data: job } = await admin.from('jobs').select('id, status, requester_id, mate_id, address, suburb').eq('id', job_id).maybeSingle();
  if (!job) throw new HttpError(404, 'Job not found');
  if (job.status !== 'disputed') throw new HttpError(409, 'This dispute is already resolved');
  const address = `${job.address}, ${job.suburb}`;
  const adminNote = typeof note === 'string' ? note.slice(0, 2000) : '';

  if (action === 'release') {
    const p = await completeAndRelease(job.id, 'disputed');
    await admin.from('disputes').update({ status: 'released', admin_note: adminNote, resolved_at: new Date().toISOString() }).eq('job_id', job.id);
    // Mate에게는 상태 변경 트리거가 "정산이 확정됐어요"를 보내요.
    await notify(job.requester_id, 'release_client', job.id, `/job/${job.id}`, address);
    return json({ status: 'released', payment: p.status });
  }

  // 환불: 보관 중인 결제 찾기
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
  await admin.from('disputes').update({ status: 'refunded', admin_note: adminNote, resolved_at: new Date().toISOString() }).eq('job_id', job.id);
  await notify(job.requester_id, 'refund_client', job.id, `/job/${job.id}`, address);
  await notify(job.mate_id, 'refund_mate', job.id, `/task/${job.id}`, address);
  return json({ status: 'refunded' });
}));
