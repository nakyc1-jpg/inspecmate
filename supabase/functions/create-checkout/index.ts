// 의뢰인이 Mate를 고르면 호출: Stripe Checkout 결제창 URL을 만들어 돌려줍니다.
// 결제 금액은 플랫폼 계정에 보관되고, 리포트 확인 후 release-payment가 Mate에게 지급합니다.
//
// 금액 (2026-12-16 YC 결정)
// - 기본 가격 + 큰 집 추가 요금(침실 4개 +A$15, 5개 이상 +A$25) → Inspecto 운영 수수료 12.5~20% (Mate 등급별), 나머지 Mate
//   수수료는 지원할 때 수수료와 지금 수수료 중 낮은 쪽으로, 이 결제 기록(payments.fee_rate)에 고정돼요 (supabase_mate_fee_tiers.sql)
// - 부스트(+A$10/+A$20) → 100% Mate
// - 신규 가입 쿠폰: 지금까지 결제된 예약이 없으면 기본 가격만 10% 할인. 할인은 플랫폼 수수료에서 부담.
// - use_credit: 묶음권 쿠폰이 기본 가격을 대신하고, 추가 요금·부스트만 카드로 결제해요.
//   (결제가 확인되면 웹훅이 쿠폰을 쓰고 Mate를 배정해요)
// 요청: { job_id, mate_id, return_url?, use_credit? }  응답: { url, discount_cents }
import { admin, handler, HttpError, json, requireUser, returnUrl, stripe } from '../_shared/common.ts';

/** 이 예약의 수수료. tiered = 등급 수수료 SQL을 실행했는지 (그 전에는 20% 그대로, payments.fee_rate 열도 없어요) */
async function bookingFeeRate(jobId: string, mateId: string): Promise<{ rate: number; tiered: boolean }> {
  const { data, error } = await admin.rpc('booking_fee_rate', { p_job: jobId, p_mate: mateId });
  if (!error && data != null) return { rate: Number(data), tiered: true };
  const { data: rate } = await admin.rpc('platform_fee_rate');
  return { rate: Number(rate ?? 0.2), tiered: false };
}

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { job_id, mate_id, return_url, use_credit } = await req.json();
  if (!job_id || !mate_id) throw new HttpError(400, 'job_id and mate_id are required');

  const { data: job } = await admin.from('jobs').select('*').eq('id', job_id).maybeSingle();
  if (!job || job.requester_id !== user.id) throw new HttpError(404, 'Job not found');
  if (job.status !== 'open' || job.paid) throw new HttpError(409, 'This job is no longer open');

  const { data: applied } = await admin.from('applications').select('*').eq('job_id', job_id).eq('mate_id', mate_id).maybeSingle();
  if (!applied) throw new HttpError(409, 'This Mate has not applied');
  // 의뢰를 고친 뒤 아직 "할 수 있어요"를 안 누른 Mate는 고를 수 없어요 (supabase_edit_reconfirm.sql)
  if (Array.isArray(applied.reconfirm) && applied.reconfirm.length > 0) throw new HttpError(409, 'MATE_RECONFIRM: this Mate has not confirmed the changes yet');
  const { data: mate } = await admin.from('profiles').select('full_name').eq('id', mate_id).single();

  // 금액은 DB에 저장된 값(가격표·서버 계산)만 사용. 추가 요금 SQL 실행 전이면 0
  const price = job.price_cents as number;
  const surcharge = Number(job.surcharge_cents ?? 0);
  const boost = Number(job.boost_cents ?? 0);
  const extra = surcharge + boost;
  const { rate: feeRate, tiered } = await bookingFeeRate(job.id, mate_id);
  const basePayout = Math.round(price * (1 - feeRate));
  const extraPayout = Math.round(surcharge * (1 - feeRate)) + boost;

  const extrasText = [
    surcharge ? `Large home +A$${(surcharge / 100).toFixed(2)}` : '',
    boost ? `Boost +A$${(boost / 100).toFixed(2)} (100% to Mate)` : '',
  ].filter(Boolean).join(' · ');
  const back = returnUrl(return_url);
  const common = {
    mode: 'payment' as const,
    currency: 'aud',
    customer_email: user.email,
    // 31분 안에 결제하지 않으면 만료 (Stripe 최소 30분)
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: back,
    cancel_url: back,
  };

  // 묶음권 쿠폰 + 추가 금액 카드 결제
  if (use_credit) {
    if (extra <= 0) throw new HttpError(400, 'No extra to pay. Book with the credit directly.');
    const { data: credit } = await admin.from('credits').select('id, unit_cents')
      .eq('user_id', user.id).eq('tier', job.tier).eq('status', 'available').gt('expires_at', new Date().toISOString())
      .order('expires_at').limit(1).maybeSingle();
    if (!credit) throw new HttpError(409, 'No bundle credit available for this service');

    const meta = { job_id: job.id, mate_id, credit_id: credit.id, kind: 'credit_extra' };
    const session = await stripe.checkout.sessions.create({
      ...common,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'aud',
          unit_amount: extra,
          product_data: {
            name: `Extras for your inspection (${job.tier}, paid with a 3-pack credit) · ${job.address}, ${job.suburb}`,
            description: `Mate: ${mate?.full_name ?? ''} · ${job.inspect_date} ${job.inspect_time} · ${extrasText}`,
          },
        },
      }],
      payment_intent_data: { transfer_group: job.id, metadata: meta },
      metadata: meta,
    });
    const payout = basePayout + extraPayout;
    const amount = credit.unit_cents + extra;
    const { error } = await admin.from('payments').insert({
      job_id: job.id,
      mate_id,
      checkout_session_id: session.id,
      amount_cents: amount,
      fee_cents: amount - payout,
      payout_cents: payout,
      status: 'pending',
      coupon: 'credit',
      credit_id: credit.id,
      discount_cents: price - credit.unit_cents,
      extra_cents: extra,
      boost_cents: boost,
      extra_payout_cents: extraPayout,
      ...(tiered ? { fee_rate: feeRate } : {}),
    });
    if (error) throw error;
    return json({ url: session.url, discount_cents: 0 });
  }

  // 신규 가입 쿠폰 (할인 SQL을 아직 실행하지 않았으면 할인 없이 진행). 기본 가격에만 적용
  let discount = 0;
  const { data: eligible, error: eligErr } = await admin.rpc('welcome_eligible', { p_user: user.id, p_job: job.id });
  if (!eligErr && eligible) {
    const { data: wrate } = await admin.rpc('welcome_discount_rate');
    discount = Math.round(price * Number(wrate ?? 0.1));
  }
  const amount = price + extra - discount;
  const payout = basePayout + extraPayout;

  const session = await stripe.checkout.sessions.create({
    ...common,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'aud',
        unit_amount: amount,
        product_data: {
          name: `Rental inspection (${job.tier}) · ${job.address}, ${job.suburb}`,
          description: `Mate: ${mate?.full_name ?? ''} · ${job.inspect_date} ${job.inspect_time}`
            + (extrasText ? ` · ${extrasText}` : '')
            + (discount ? ` · Welcome 10% off (−A$${(discount / 100).toFixed(2)})` : ''),
        },
      },
    }],
    payment_intent_data: {
      transfer_group: job.id,
      metadata: { job_id: job.id, mate_id },
    },
    metadata: { job_id: job.id, mate_id },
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
    // 추가 요금 SQL 실행 전이면 열이 없으니 0일 때는 보내지 않아요
    ...(extra ? { extra_cents: extra, boost_cents: boost } : {}),
    ...(tiered ? { fee_rate: feeRate } : {}),
  });
  if (error) throw error;

  return json({ url: session.url, discount_cents: discount });
}));
