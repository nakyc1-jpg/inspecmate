// Stripe가 결제 결과를 알려주는 주소. 결제가 확인돼야만 Mate가 배정됩니다.
// Stripe 대시보드 > Developers > Webhooks 에 이 함수 URL을 등록하세요 (가이드 참고).
import Stripe from 'npm:stripe@23';
import { admin, stripe, syncPayoutAccount } from '../_shared/common.ts';

const crypto = Stripe.createSubtleCryptoProvider();
// 플랫폼 이벤트용 시크릿, (선택) 연결 계정 이벤트용 시크릿
const secrets = [Deno.env.get('STRIPE_WEBHOOK_SECRET'), Deno.env.get('STRIPE_CONNECT_WEBHOOK_SECRET')].filter(Boolean) as string[];

async function verify(body: string, sig: string): Promise<Stripe.Event> {
  let last: unknown;
  for (const s of secrets) {
    try { return await stripe.webhooks.constructEventAsync(body, sig, s, undefined, crypto); } catch (e) { last = e; }
  }
  throw last ?? new Error('No webhook secret configured');
}

/** 3회 묶음권 결제 확인 → 쿠폰 3장 발급 (두 번 와도 한 번만) */
async function onBundlePaid(session: Stripe.Checkout.Session) {
  const bundleId = session.metadata?.bundle_id;
  if (!bundleId || session.payment_status !== 'paid') return;
  const pi = await stripe.paymentIntents.retrieve(session.payment_intent as string);
  const chargeId = typeof pi.latest_charge === 'string' ? pi.latest_charge : pi.latest_charge?.id;
  const { error } = await admin.rpc('fulfil_bundle', { p_bundle: bundleId, p_payment_intent: pi.id, p_charge: chargeId ?? null });
  if (error) throw error;
}

/** 묶음권 쿠폰 + 추가 요금·부스트 카드 결제 확인 → 쿠폰 사용, Mate 배정 (안 되면 카드 결제 환불) */
async function onCreditExtraPaid(session: Stripe.Checkout.Session) {
  if (session.payment_status !== 'paid') return;
  const pi = await stripe.paymentIntents.retrieve(session.payment_intent as string);
  const chargeId = typeof pi.latest_charge === 'string' ? pi.latest_charge : pi.latest_charge?.id;
  const { data: booked, error } = await admin.rpc('book_credit_with_extra', { p_session: session.id, p_intent: pi.id, p_charge: chargeId ?? null });
  if (error) throw error;
  if (!booked) {
    await stripe.refunds.create({ payment_intent: pi.id }, { idempotencyKey: `refund-${session.id}` });
    await admin.from('payments').update({ status: 'refunded', extra_payment_intent_id: pi.id, extra_charge_id: chargeId, updated_at: new Date().toISOString() })
      .eq('checkout_session_id', session.id).eq('status', 'pending');
  }
}

async function onCheckoutPaid(session: Stripe.Checkout.Session) {
  if (session.metadata?.kind === 'bundle') return onBundlePaid(session);
  if (session.metadata?.kind === 'credit_extra') return onCreditExtraPaid(session);
  const jobId = session.metadata?.job_id;
  const mateId = session.metadata?.mate_id;
  if (!jobId || !mateId || session.payment_status !== 'paid') return;

  const pi = await stripe.paymentIntents.retrieve(session.payment_intent as string);
  const chargeId = typeof pi.latest_charge === 'string' ? pi.latest_charge : pi.latest_charge?.id;

  // 의뢰가 아직 모집 중일 때만 배정 (동시에 두 번 결제한 경우 등은 환불)
  const { data: job } = await admin.from('jobs')
    .update({ status: 'assigned', mate_id: mateId, paid: true })
    .eq('id', jobId).eq('status', 'open').eq('paid', false)
    .select('id').maybeSingle();

  if (!job) {
    await stripe.refunds.create({ payment_intent: pi.id }, { idempotencyKey: `refund-${session.id}` });
    await admin.from('payments').update({ status: 'refunded', payment_intent_id: pi.id, charge_id: chargeId, updated_at: new Date().toISOString() })
      .eq('checkout_session_id', session.id);
    return;
  }
  await admin.from('payments').update({ status: 'held', payment_intent_id: pi.id, charge_id: chargeId, updated_at: new Date().toISOString() })
    .eq('checkout_session_id', session.id);
  // 다른 지원자 정리
  await admin.from('applications').delete().eq('job_id', jobId).neq('mate_id', mateId);
}

Deno.serve(async req => {
  const sig = req.headers.get('Stripe-Signature');
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await verify(body, sig ?? '');
  } catch (e) {
    console.error('webhook signature failed', e);
    return new Response('bad signature', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await onCheckoutPaid(event.data.object as Stripe.Checkout.Session);
        break;
      case 'checkout.session.expired':
        await admin.from('bundles').update({ status: 'expired' })
          .eq('checkout_session_id', (event.data.object as Stripe.Checkout.Session).id).eq('status', 'pending');
        await admin.from('payments').update({ status: 'expired', updated_at: new Date().toISOString() })
          .eq('checkout_session_id', (event.data.object as Stripe.Checkout.Session).id).eq('status', 'pending');
        break;
      case 'account.updated':
        await syncPayoutAccount((event.data.object as Stripe.Account).id);
        break;
    }
  } catch (e) {
    console.error(event.type, e);
    return new Response('handler error', { status: 500 }); // Stripe가 나중에 다시 보냄
  }
  return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } });
});
