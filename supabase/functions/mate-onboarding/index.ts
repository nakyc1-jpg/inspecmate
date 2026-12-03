// Mate 등록 + 정산 계좌 연결 (Stripe Connect Express)
// 요청: { return_url?, check_only? }
// 응답: { ready: true } 이미 지급 받을 준비 완료
//       { ready: false, url } 이 URL에서 신분·계좌 정보 입력 (Stripe 호스팅 화면)
import { admin, handler, json, requireUser, returnUrl, stripe, syncPayoutAccount } from '../_shared/common.ts';

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { return_url, check_only } = await req.json().catch(() => ({}));

  // 이 계정을 Mate로 표시 (일감 목록이 보이게 됨)
  await admin.from('profiles').update({ is_mate: true }).eq('id', user.id);

  let { data: acct } = await admin.from('mate_payout_accounts').select('*').eq('mate_id', user.id).maybeSingle();
  if (!acct) {
    const account = await stripe.accounts.create({
      type: 'express',
      country: 'AU',
      email: user.email,
      business_type: 'individual',
      capabilities: { transfers: { requested: true } },
      metadata: { user_id: user.id },
    }, { idempotencyKey: `connect-${user.id}` });
    const { data, error } = await admin.from('mate_payout_accounts')
      .insert({ mate_id: user.id, stripe_account_id: account.id }).select().single();
    if (error) throw error;
    acct = data;
  }

  const ready = await syncPayoutAccount(acct.stripe_account_id);
  if (ready || check_only) return json({ ready });

  const back = returnUrl(return_url);
  const link = await stripe.accountLinks.create({
    account: acct.stripe_account_id,
    type: 'account_onboarding',
    refresh_url: back,
    return_url: back,
  });
  return json({ ready: false, url: link.url });
}));
