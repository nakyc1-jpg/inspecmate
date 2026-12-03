// 의뢰인이 리포트를 확인하고 "결제 확정"을 누르면 호출: 의뢰 완료 처리 + Mate에게 80% 지급
// 요청: { job_id }  응답: { status: 'released' | 'release_pending' }
import { admin, handler, HttpError, json, releaseToMate, requireUser } from '../_shared/common.ts';

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { job_id } = await req.json();

  const { data: job } = await admin.from('jobs').select('id, requester_id, status').eq('id', job_id).maybeSingle();
  if (!job || job.requester_id !== user.id) throw new HttpError(404, 'Job not found');
  if (job.status !== 'reported') throw new HttpError(409, 'Report is not ready to confirm');

  const { data: payment } = await admin.from('payments').select('id')
    .eq('job_id', job_id).in('status', ['held', 'release_pending', 'released']).maybeSingle();
  if (!payment) throw new HttpError(409, 'No held payment for this job');

  // 상태를 먼저 완료로 바꿔 중복 확정을 막고, 지급은 멱등 키로 한 번만
  const { data: done } = await admin.from('jobs').update({ status: 'completed' })
    .eq('id', job_id).eq('status', 'reported').select('id').maybeSingle();
  if (!done) throw new HttpError(409, 'Already confirmed');

  const p = await releaseToMate(payment.id);
  return json({ status: p.status });
}));
