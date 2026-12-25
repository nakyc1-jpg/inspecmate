// 가까운 Mate에게 새 의뢰 알림.
// - 의뢰가 등록되면 DB가 바로 부릅니다(body: { job_id }).
// - pg_cron이 5분마다 부릅니다(body: {}): 30분 지나도 지원자가 없는 의뢰를 10km로 넓혀 다시 보내고, 놓친 의뢰도 처리합니다.
// 매물 주소를 지도 좌표로 바꿔 jobs에 저장한 뒤(체크인 때도 이 좌표를 다시 씀), DB 함수 job_alert_round가 알림을 보냅니다.
// 요청 헤더 x-cron-secret 은 DB Vault의 'job_alerts_secret' 값과 같아야 합니다
// (supabase/migrations/20261208020000_job_alerts.sql).
import { admin, handler, HttpError, json } from '../_shared/common.ts';
import { geocode } from '../_shared/geo.ts';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

Deno.serve(handler(async req => {
  const secret = req.headers.get('x-cron-secret') ?? '';
  const { data: allowed, error } = await admin.rpc('check_job_alerts_secret', { p_secret: secret });
  if (error) throw error;
  if (!allowed) throw new HttpError(401, 'Not allowed');

  const body = await req.json().catch(() => ({})) as { job_id?: string };
  let q = admin.from('jobs').select('*') // postcode 칸은 supabase_suburb_postcode.sql 뒤에 생겨요
    .eq('status', 'open').lt('alert_stage', 2);
  q = body.job_id
    ? q.eq('id', body.job_id)
    : q.gte('created_at', new Date(Date.now() - 24 * 3600e3).toISOString()).order('created_at').limit(50);
  const { data: jobs, error: jobsErr } = await q;
  if (jobsErr) throw jobsErr;

  const result: { id: string; stage?: number; sent?: number; error?: string }[] = [];
  let geocoded = 0;
  for (const job of jobs ?? []) {
    try {
      if (job.geo_precision == null) {
        // OpenStreetMap은 초당 1건까지만
        if (geocoded++ > 0) await sleep(1100);
        try {
          const geo = await geocode(job.address, job.suburb, job.postcode);
          const { error: upErr } = await admin.from('jobs')
            .update(geo ? { lat: geo.lat, lng: geo.lng, geo_precision: geo.precision } : { geo_precision: 'none' })
            .eq('id', job.id);
          if (upErr) throw upErr;
        } catch (e) {
          // 지도 검색이 잠시 안 되면 좌표 없이 진행 → 모든 Mate에게 (알림이 늦어지는 것보다 나음)
          console.error('geocode', job.id, e);
        }
      }
      const { data, error: rpcErr } = await admin.rpc('job_alert_round', { p_job: job.id });
      if (rpcErr) throw rpcErr;
      result.push({ id: job.id, ...(data as { stage: number; sent: number }) });
    } catch (e) {
      console.error(job.id, e);
      result.push({ id: job.id, error: e instanceof Error ? e.message : String((e as { message?: unknown })?.message ?? e) });
    }
  }
  console.log('job-alerts', JSON.stringify(result));
  return json({ jobs: result });
}));
