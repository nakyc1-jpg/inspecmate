// Mate 등록 + 정산 계좌 연결 (Stripe Connect, Accounts v2 수취인 계정)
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
    // Stripe는 새 Connect 플랫폼에 Accounts v2를 요구합니다.
    // Mate는 플랫폼에서 송금만 받는 '수취인(recipient)' 계정이고, Express 대시보드에서 정산 내역을 봅니다.
    const { data: prof } = await admin.from('profiles').select('full_name').eq('id', user.id).single();
    const account = await stripe.v2.core.accounts.create({
      contact_email: user.email,
      display_name: prof?.full_name || user.email,
      identity: { country: 'au', entity_type: 'individual' },
      dashboard: 'express',
      defaults: { responsibilities: { fees_collector: 'application', losses_collector: 'application' } },
      configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
      metadata: { user_id: user.id },
      include: ['configuration.recipient'],
    }, { idempotencyKey: `connect-v2-${user.id}` });
    // 화면 진입 시 자동 확인과 버튼 클릭이 동시에 와도 부딪히지 않게, 이미 있으면 그대로 둡니다.
    const { error } = await admin.from('mate_payout_accounts')
      .upsert({ mate_id: user.id, stripe_account_id: account.id }, { onConflict: 'mate_id', ignoreDuplicates: true });
    if (error) throw error;
    ({ data: acct } = await admin.from('mate_payout_accounts').select('*').eq('mate_id', user.id).single());
  }

  const ready = await syncPayoutAccount(acct.stripe_account_id);
  if (ready || check_only) return json({ ready });

  const back = returnUrl(return_url);
  const link = await stripe.v2.core.accountLinks.create({
    account: acct.stripe_account_id,
    use_case: {
      type: 'account_onboarding',
      account_onboarding: { refresh_url: back, return_url: back },
    },
  });
  return json({ ready: false, url: link.url });
}));
