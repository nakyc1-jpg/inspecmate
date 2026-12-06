// 3회 묶음권 구매: 같은 등급 3회를 10% 할인된 값으로 미리 결제하는 Stripe Checkout 결제창을 만듭니다.
// 결제가 확인되면(stripe-webhook) 쿠폰 3장이 발급되고, 1년 동안 같은 등급 의뢰에 쓸 수 있습니다.
// 요청: { tier: 'basic' | 'standard' | 'premium', return_url? }  응답: { url }
import { admin, handler, HttpError, json, requireUser, returnUrl, stripe } from '../_shared/common.ts';

const QUANTITY = 3;

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { tier, return_url } = await req.json();

  // 금액은 DB 가격표와 할인율로만 계산 (앱이 보낸 금액은 믿지 않음)
  const { data: row } = await admin.from('tiers').select('id, price_cents').eq('id', tier).maybeSingle();
  if (!row) throw new HttpError(400, 'Unknown service tier');
  const { data: rate } = await admin.rpc('bundle_discount_rate');
  const full = row.price_cents * QUANTITY;
  const amount = Math.round(full * (1 - Number(rate ?? 0.1)));
  const unit = Math.round(amount / QUANTITY);

  const { data: bundle, error } = await admin.from('bundles').insert({
    user_id: user.id, tier: row.id, quantity: QUANTITY, amount_cents: amount, unit_cents: unit, status: 'pending',
  }).select('id').single();
  if (error) throw error;

  const back = returnUrl(return_url);
  const name = row.id.charAt(0).toUpperCase() + row.id.slice(1);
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
          name: `Inspecmate 3-pack · ${name} rental inspections`,
          description: `${QUANTITY} × ${name} inspections, 10% off (A$${(full / 100).toFixed(2)} → A$${(amount / 100).toFixed(2)}). Valid for 1 year.`,
        },
      },
    }],
    payment_intent_data: { metadata: { kind: 'bundle', bundle_id: bundle.id } },
    metadata: { kind: 'bundle', bundle_id: bundle.id },
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: back,
    cancel_url: back,
  });

  await admin.from('bundles').update({ checkout_session_id: session.id }).eq('id', bundle.id);
  return json({ url: session.url });
}));
