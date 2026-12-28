// 의뢰인이 리포트를 확인하고 "결제 확정"을 누르면 호출: 의뢰 완료 처리 + Mate 몫(결제 때 고정된 금액) 지급
// 요청: { job_id }  응답: { status: 'released' | 'release_pending' }
import { admin, completeAndRelease, handler, HttpError, json, requireUser } from '../_shared/common.ts';

Deno.serve(handler(async req => {
  const user = await requireUser(req);
  const { job_id } = await req.json();

  const { data: job } = await admin.from('jobs').select('id, requester_id, status').eq('id', job_id).maybeSingle();
  if (!job || job.requester_id !== user.id) throw new HttpError(404, 'Job not found');
  if (job.status !== 'reported') throw new HttpError(409, 'Report is not ready to confirm');

  const p = await completeAndRelease(job_id);
  return json({ status: p.status });
}));
