// 서버 함수 공통: Stripe/Supabase 관리자 클라이언트, 로그인 사용자 확인, 응답 헬퍼
import Stripe from 'npm:stripe@23';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing secret: ${name}`);
  return v;
}

export const stripe = new Stripe(env('STRIPE_SECRET_KEY'), {
  httpClient: Stripe.createFetchHttpClient(),
});

// service role 키는 RLS를 우회합니다. 서버 함수 안에서만 사용하세요.
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY는 Supabase가 자동으로 넣어줍니다.
export const admin: SupabaseClient = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false },
});

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** 요청의 로그인 토큰으로 사용자를 확인합니다. */
export async function requireUser(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Not signed in');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) {
    // 로그에서 원인을 볼 수 있게 남겨요 (예: session_not_found = 다른 기기에서 전체 로그아웃됨, 토큰 만료 등)
    console.warn('requireUser rejected:', error?.code ?? '', error?.message ?? 'no user');
    throw new HttpError(401, 'Not signed in');
  }
  return data.user;
}

/** OPTIONS 처리, 에러를 JSON으로 바꿔주는 래퍼 */
export function handler(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    try {
      return await fn(req);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      console.error(e);
      // DB(PostgREST) 오류는 Error가 아닌 객체라서 message를 직접 꺼냅니다.
      const msg = e instanceof Error ? e.message
        : (e && typeof e === 'object' && 'message' in e) ? String((e as { message: unknown }).message)
        : String(e);
      return json({ error: msg }, status);
    }
  };
}

/** 앱이 넘겨준 복귀 주소. 비어 있으면 APP_RETURN_URL 시크릿을 씁니다. */
export function returnUrl(fromApp: unknown): string {
  const fallback = Deno.env.get('APP_RETURN_URL') ?? 'https://example.com';
  if (typeof fromApp !== 'string' || !fromApp) return fallback;
  let u: URL;
  try { u = new URL(fromApp); } catch { return fallback; }
  if (u.protocol === 'https:' || u.protocol === 'http:') return fromApp;
  // 휴대폰 앱 주소(inspecmate://, Expo Go의 exp://)는 Stripe가 "Not a valid URL"로 거절해요.
  // 그래서 https 중계 주소(app-return 함수)를 넘기고, 그 함수가 앱 주소로 다시 보내 줘요.
  if (APP_SCHEMES.includes(u.protocol)) {
    return `${env('SUPABASE_URL')}/functions/v1/app-return?to=${encodeURIComponent(fromApp)}`;
  }
  return fallback;
}

/** app-return이 되돌려 보낼 수 있는 앱 주소 종류 (아무 주소로나 보내지 않도록) */
export const APP_SCHEMES = ['inspecmate:', 'exp:', 'exps:'];

/**
 * 보관 중인 결제를 Mate에게 지급(Stripe Transfer).
 * Mate 정산 계정이 아직 준비되지 않았으면 release_pending으로 두고,
 * 계정 준비가 끝나면(mate-onboarding 상태 확인 또는 account.updated 웹훅) 다시 시도합니다.
 */
export async function releaseToMate(paymentId: string) {
  const { data: p, error } = await admin.from('payments').select('*').eq('id', paymentId).single();
  if (error || !p) throw new Error('payment not found');
  if (p.status === 'released') return p;
  if (p.status !== 'held' && p.status !== 'release_pending') throw new Error(`payment is ${p.status}`);

  const { data: acct } = await admin.from('mate_payout_accounts').select('*').eq('mate_id', p.mate_id).maybeSingle();
  if (!acct?.payouts_enabled) {
    await admin.from('payments').update({ status: 'release_pending', updated_at: new Date().toISOString() }).eq('id', p.id);
    return { ...p, status: 'release_pending' };
  }

  // 묶음권 쿠폰 + 카드(추가 요금·부스트)로 예약한 건은 결제가 두 개라서 두 번 나눠 보내요.
  // 기본 몫은 묶음권 결제에서, 추가 몫(extra_payout_cents)은 카드 결제에서. 부분 환불 땐 둘 다 같은 비율로 줄여 둬요.
  const extraPart = p.extra_charge_id ? Math.min(Number(p.extra_payout_cents ?? 0), p.payout_cents) : 0;
  const mainAmount = p.payout_cents - extraPart;

  // 이미 보낸 송금이 있으면 다시 보내지 않아요 (예: 기본 몫은 갔는데 추가 몫에서 실패했던 경우)
  const sent = await stripe.transfers.list({ destination: acct.stripe_account_id, limit: 100 });
  const already = (part: 'main' | 'extra') => sent.data.find(t => t.metadata?.payment_id === p.id && (t.metadata?.part ?? 'main') === part && !t.reversed);

  // source_transaction(결제에 묶어 지급)을 쓰면 transfer_group을 넣지 않아요.
  // 결제에 이미 transfer_group(의뢰 id)이 있어서 Stripe가 "You cannot use transfer_group if the source_transaction already has one set" 오류를 내요 (2026-12-28).
  // 송금은 그 결제의 transfer_group을 그대로 이어받아요.
  const transfer = mainAmount <= 0 ? null : already('main') ?? await stripe.transfers.create({
    amount: mainAmount,
    currency: 'aud',
    destination: acct.stripe_account_id,
    // 결제 대금이 정산되기 전이어도 해당 결제에 묶어서 지급 예약
    ...(p.charge_id ? { source_transaction: p.charge_id } : { transfer_group: p.job_id }),
    metadata: { job_id: p.job_id, payment_id: p.id },
  }, { idempotencyKey: `release-v2-${p.id}` });

  let extraTransferId: string | undefined;
  if (extraPart > 0) {
    const t2 = already('extra') ?? await stripe.transfers.create({
      amount: extraPart,
      currency: 'aud',
      destination: acct.stripe_account_id,
      source_transaction: p.extra_charge_id,
      metadata: { job_id: p.job_id, payment_id: p.id, part: 'extra' },
    }, { idempotencyKey: `release-extra-v2-${p.id}` });
    extraTransferId = t2.id;
  }

  await admin.from('payments')
    .update({ status: 'released', transfer_id: transfer?.id ?? extraTransferId, ...(extraTransferId ? { extra_transfer_id: extraTransferId } : {}), updated_at: new Date().toISOString() })
    .eq('id', p.id);
  return { ...p, status: 'released', transfer_id: transfer?.id ?? extraTransferId };
}

/**
 * 리포트 확정: 의뢰를 완료(completed)로 바꾸고 보관 중인 결제를 Mate에게 지급.
 * 의뢰인의 "결제 확정" 버튼(release-payment), 48시간 자동 확정(auto-confirm),
 * 관리자의 문제 제기 처리(resolve-dispute, fromStatus 'disputed')가 함께 씁니다.
 */
export async function completeAndRelease(jobId: string, fromStatus: 'reported' | 'disputed' = 'reported') {
  const { data: payment } = await admin.from('payments').select('id')
    .eq('job_id', jobId).in('status', ['held', 'release_pending', 'released']).maybeSingle();
  if (!payment) throw new HttpError(409, 'No held payment for this job');
  // 중개인 거부 신고를 관리자가 검토 중이면 아직 지급하지 않아요 (승인되면 금액이 바뀌어요). 표가 없으면 건너뜀
  if (fromStatus === 'reported') {
    const { data: refusal, error: rErr } = await admin.from('agent_refusals').select('status').eq('job_id', jobId).maybeSingle();
    // 표가 아직 없으면(42P01) 건너뛰고, 권한 오류 같은 다른 오류면 지급하지 않아요
    if (rErr && rErr.code !== '42P01') throw new HttpError(500, `agent_refusals: ${rErr.message}`);
    if (refusal?.status === 'pending') throw new HttpError(409, 'REFUSAL_PENDING');
  }

  // 상태를 먼저 완료로 바꿔 중복 확정을 막고, 지급은 멱등 키로 한 번만
  const { data: done } = await admin.from('jobs').update({ status: 'completed' })
    .eq('id', jobId).eq('status', fromStatus).select('id').maybeSingle();
  if (!done) throw new HttpError(409, 'Already confirmed');

  return await releaseToMate(payment.id);
}

/** Stripe 계정 상태를 DB에 반영하고, 지급 대기 중인 건이 있으면 지급합니다. (Accounts v2) */
export async function syncPayoutAccount(accountId: string) {
  const account = await stripe.v2.core.accounts.retrieve(accountId, { include: ['configuration.recipient'] });
  // Mate가 지급(Transfer)을 받으려면 recipient 설정의 stripe_transfers 기능이 active여야 합니다.
  const enabled = account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status === 'active';
  const { data: row } = await admin.from('mate_payout_accounts')
    .update({ payouts_enabled: enabled, updated_at: new Date().toISOString() })
    .eq('stripe_account_id', accountId)
    .select('mate_id')
    .maybeSingle();
  if (enabled && row) {
    const { data: pending } = await admin.from('payments').select('id').eq('mate_id', row.mate_id).eq('status', 'release_pending');
    for (const p of pending ?? []) await releaseToMate(p.id);
  }
  return enabled;
}
