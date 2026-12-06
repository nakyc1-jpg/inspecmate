// 의뢰인이 Mate를 고르면 호출: Stripe Checkout 결제창 URL을 만들어 돌려줍니다.
// 결제 금액은 플랫폼 계정에 보관되고, 리포트 확인 후 release-payment가 Mate에게 80%를 보냅니다.
// 신규 가입 쿠폰: 지금까지 결제된 예약이 없으면 자동으로 10% 할인. 할인은 플랫폼 수수료에서 부담하고
// Mate는 원래 가격의 80%를 그대로 받습니다.
// 요청: { job_id, mate_id, return_url? }  응답: { url, discount_cents }
import { admin, handler, HttpError, json, requireUser, returnUrl, stripe } from '../_shared/common.ts';

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { job_id, mate_id, return_url } = await req.json();
  if (!job_id || !mate_id) throw new HttpError(400, 'job_id and mate_id are required');

  const { data: job } = await admin.from('jobs').select('*').eq('id', job_id).maybeSingle();
  if (!job || job.requester_id !== user.id) throw new HttpError(404, 'Job not found');
  if (job.status !== 'open' || job.paid) throw new HttpError(409, 'This job is no longer open');

  const { data: applied } = await admin.from('applications').select('mate_id').eq('job_id', job_id).eq('mate_id', mate_id).maybeSingle();
  if (!applied) throw new HttpError(409, 'This Mate has not applied');
  const { data: mate } = await admin.from('profiles').select('full_name').eq('id', mate_id).single();

  // 금액은 DB에 저장된 값(가격표 기준)만 사용
  const price = job.price_cents as number;
  const { data: rate } = await admin.rpc('platform_fee_rate');
  const payout = Math.round(price * (1 - Number(rate ?? 0.2)));

  // 신규 가입 쿠폰 (할인 SQL을 아직 실행하지 않았으면 할인 없이 진행)
  let discount = 0;
  const { data: eligible, error: eligErr } = await admin.rpc('welcome_eligible', { p_user: user.id, p_job: job.id });
  if (!eligErr && eligible) {
    const { data: wrate } = await admin.rpc('welcome_discount_rate');
    discount = Math.round(price * Number(wrate ?? 0.1));
  }
  const amount = price - discount;

  const back = returnUrl(return_url);
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    currency: 'aud',
    customer_email: user.email,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'aud',
        unit_amount: amount,
        product_data: {
          name: `Rental inspection (${job.tier}) · ${job.address}, ${job.suburb}`,
          description: `Mate: ${mate?.full_name ?? ''} · ${job.inspect_date} ${job.inspect_time}`
            + (discount ? ` · Welcome 10% off (A$${(price / 100).toFixed(2)} → A$${(amount / 100).toFixed(2)})` : ''),
        },
      },
    }],
    payment_intent_data: {
      transfer_group: job.id,
      metadata: { job_id: job.id, mate_id },
    },
    metadata: { job_id: job.id, mate_id },
    // 31분 안에 결제하지 않으면 만료 (Stripe 최소 30분)
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: back,
    cancel_url: back,
  });

  const { error } = await admin.from('payments').insert({
    job_id: job.id,
    mate_id,
    checkout_session_id: session.id,
    amount_cents: amount,
    fee_cents: amount - payout,
    payout_cents: payout,
    status: 'pending',
    ...(discount ? { coupon: 'welcome', discount_cents: discount } : {}),
  });
  if (error) throw error;

  return json({ url: session.url, discount_cents: discount });
}));
