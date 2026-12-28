// 48시간 자동 확정: 리포트 제출 후 48시간이 지나도록 의뢰인이 확인(또는 문제 신고)하지 않은 의뢰를
// 자동으로 완료 처리하고 Mate 몫(결제 때 고정)을 지급합니다. 의뢰인의 "결제 확정" 버튼과 같은 로직입니다.
// Supabase의 pg_cron이 1시간마다 호출합니다 (supabase/migrations/20261206000000_auto_confirm.sql).
// 요청 헤더 x-cron-secret 은 DB Vault의 'auto_confirm_secret' 값과 같아야 합니다.
import { admin, completeAndRelease, handler, HttpError, json, releaseToMate } from '../_shared/common.ts';

const HOURS = 48;

Deno.serve(handler(async req => {
  const secret = req.headers.get('x-cron-secret') ?? '';
  const { data: allowed, error } = await admin.rpc('check_auto_confirm_secret', { p_secret: secret });
  if (error) throw error;
  if (!allowed) throw new HttpError(401, 'Not allowed');

  const cutoff = new Date(Date.now() - HOURS * 3600e3).toISOString();
  const result = { confirmed: [] as string[], retried: [] as string[], failed: [] as { id: string; error: string }[] };
  const fail = (id: string, e: unknown) => {
    console.error(id, e);
    result.failed.push({ id, error: e instanceof Error ? e.message : String((e as { message?: unknown })?.message ?? e) });
  };

  // 1) 리포트 제출 후 48시간이 지났는데 아직 'reported'인 의뢰 (문제 신고된 'disputed'는 제외)
  const { data: due, error: dueErr } = await admin.from('jobs')
    .select('id, reports!inner(submitted_at)')
    .eq('status', 'reported')
    .lte('reports.submitted_at', cutoff)
    .limit(100);
  if (dueErr) throw dueErr;
  for (const job of due ?? []) {
    try {
      await completeAndRelease(job.id);
      result.confirmed.push(job.id);
    } catch (e) {
      // 그사이 의뢰인이 직접 확정했으면 정상
      if (e instanceof HttpError && e.message === 'Already confirmed') continue;
      // 중개인 거부 신고를 관리자가 검토 중이면 승인·거절 뒤에 확정해요
      if (e instanceof HttpError && e.message === 'REFUSAL_PENDING') continue;
      fail(job.id, e);
    }
  }

  // 2) 완료됐는데 지급이 중간에 실패해 'held'로 남은 결제 다시 시도
  const { data: stuck, error: stuckErr } = await admin.from('payments')
    .select('id, job_id, jobs!inner(status)')
    .eq('status', 'held')
    .eq('jobs.status', 'completed')
    .limit(100);
  if (stuckErr) throw stuckErr;
  // 24시간 안 취소로 Mate 보상(25%)이 정해졌는데 지급이 실패해 'held'로 남은 결제도 다시 시도
  const { data: lateCancel, error: lcErr } = await admin.from('payments')
    .select('id, job_id, jobs!inner(status, cancel_reason)')
    .eq('status', 'held')
    .eq('jobs.status', 'cancelled')
    .eq('jobs.cancel_reason', 'client_late')
    .gt('payout_cents', 0)
    .limit(100);
  if (lcErr) console.error('late-cancel lookup failed', lcErr.message);
  for (const p of [...(stuck ?? []), ...(lateCancel ?? [])]) {
    try {
      await releaseToMate(p.id);
      result.retried.push(p.job_id);
    } catch (e) {
      fail(p.job_id, e);
    }
  }

  console.log('auto-confirm', JSON.stringify(result));
  return json(result);
}));
