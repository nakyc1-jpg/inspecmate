-- 가까운 Mate에게만 새 의뢰 알림
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮습니다.
-- 먼저 필요한 것: 채팅·푸시 SQL, 48시간 자동 확정 SQL(Vault의 project_url 사용), 서버 함수 job-alerts 배포
--
-- 흐름
-- 1) 의뢰가 등록되면 DB가 서버 함수 job-alerts를 바로 부릅니다.
-- 2) job-alerts가 매물 주소를 지도 좌표로 바꾸고(OpenStreetMap), 매물에서 5km 안에 '알림 위치'를 둔 Mate에게 알림을 보냅니다.
-- 3) 30분 동안 아무도 지원하지 않으면 5~10km 안의 Mate와 알림 위치를 아직 안 정한 Mate에게 한 번 더 보냅니다.
--    (처음에 받은 Mate에게는 다시 보내지 않아요. 5분마다 확인합니다)
-- * 주소를 지도에서 못 찾으면 처음부터 모든 Mate에게 보냅니다(예전 방식).
-- * Mate의 알림 위치는 본인만 볼 수 있는 별도 표에 저장합니다(다른 사용자에게 안 보임).

-- ---------------------------------------------------------------------------
-- 거리/단계 설정
-- ---------------------------------------------------------------------------
create or replace function public.job_alert_near_km() returns numeric language sql immutable as $$ select 5::numeric $$;
create or replace function public.job_alert_far_km() returns numeric language sql immutable as $$ select 10::numeric $$;
create or replace function public.job_alert_expand_after() returns interval language sql immutable as $$ select interval '30 minutes' $$;

-- 두 좌표 사이 거리(km)
create or replace function public.distance_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ))
$$;

-- ---------------------------------------------------------------------------
-- Mate 알림 위치 (본인만 보기, RPC로만 저장)
-- ---------------------------------------------------------------------------
create table if not exists public.mate_areas (
  mate_id uuid primary key references public.profiles on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  label text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.mate_areas enable row level security;
drop policy if exists "own area" on public.mate_areas;
create policy "own area" on public.mate_areas for select to authenticated using (mate_id = auth.uid());
grant select on public.mate_areas to authenticated;
grant all on public.mate_areas to service_role;

-- 약 100m 단위로 반올림해서 저장 (정확한 집 위치는 남기지 않음)
create or replace function public.set_mate_area(p_lat double precision, p_lng double precision, p_label text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.mate_areas (mate_id, lat, lng, label, updated_at)
  values (auth.uid(), round(p_lat::numeric, 3), round(p_lng::numeric, 3), left(coalesce(p_label, ''), 80), now())
  on conflict (mate_id) do update set lat = excluded.lat, lng = excluded.lng, label = excluded.label, updated_at = now();
end $$;
create or replace function public.clear_mate_area() returns void
language sql security definer set search_path = public as $$
  delete from public.mate_areas where mate_id = auth.uid()
$$;
revoke execute on function public.set_mate_area, public.clear_mate_area from anon, public;
grant execute on function public.set_mate_area, public.clear_mate_area to authenticated;

-- ---------------------------------------------------------------------------
-- 의뢰의 알림 단계: 0 = 아직, 1 = 5km 보냄, 2 = 끝(10km까지 보냈거나 모두에게 보냄)
-- ---------------------------------------------------------------------------
alter table public.jobs add column if not exists alert_stage int not null default 0;
alter table public.jobs add column if not exists alert_sent_at timestamptz;

create or replace function public.jobs_alert_reset() returns trigger
language plpgsql set search_path = public as $$
begin
  new.alert_stage := 0;
  new.alert_sent_at := null;
  return new;
end $$;
drop trigger if exists jobs_alert_reset on public.jobs;
create trigger jobs_alert_reset before insert on public.jobs
  for each row execute function public.jobs_alert_reset();

-- 한 번에 한 단계씩 진행. 서버 함수(job-alerts)가 좌표를 저장한 뒤 부릅니다. 보낸 Mate 수를 돌려줍니다.
create or replace function public.job_alert_round(p_job uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  a jsonb;
  r record;
  n int := 0;
  v_has_geo boolean;
begin
  select * into j from public.jobs where id = p_job for update;
  if j.id is null or j.status <> 'open' or j.alert_stage >= 2 then
    return jsonb_build_object('stage', coalesce(j.alert_stage, -1), 'sent', 0);
  end if;
  v_has_geo := j.lat is not null and j.lng is not null and coalesce(j.geo_precision, '') <> 'none';
  a := public.job_args(j);

  if j.alert_stage = 0 then
    for r in
      select p.id, case when v_has_geo and m.mate_id is not null then public.distance_km(m.lat, m.lng, j.lat, j.lng) end as km
      from public.profiles p
      left join public.mate_areas m on m.mate_id = p.id
      where p.is_mate and p.id <> j.requester_id
        and exists (select 1 from public.push_tokens t where t.user_id = p.id)
        and (not v_has_geo  -- 주소를 못 찾았으면 모두에게
             or (m.mate_id is not null and public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_near_km()))
    loop
      perform public.notify(r.id, 'new_job', j.id, '/task/' || j.id,
        a || case when r.km is not null then jsonb_build_object('suburb', j.suburb || ' (' || round(r.km::numeric, 1) || ' km)') else '{}' end);
      n := n + 1;
    end loop;
    update public.jobs set alert_stage = case when v_has_geo then 1 else 2 end, alert_sent_at = now() where id = j.id;
    return jsonb_build_object('stage', case when v_has_geo then 1 else 2 end, 'sent', n);
  end if;

  -- 2단계: 30분 지났고 지원자가 없을 때만
  if j.alert_sent_at > now() - public.job_alert_expand_after()
     or exists (select 1 from public.applications x where x.job_id = j.id) then
    if exists (select 1 from public.applications x where x.job_id = j.id) then
      update public.jobs set alert_stage = 2 where id = j.id;  -- 지원자가 생겼으면 넓힐 필요 없음
    end if;
    return jsonb_build_object('stage', j.alert_stage, 'sent', 0);
  end if;

  for r in
    select p.id, case when m.mate_id is not null then public.distance_km(m.lat, m.lng, j.lat, j.lng) end as km
    from public.profiles p
    left join public.mate_areas m on m.mate_id = p.id
    where p.is_mate and p.id <> j.requester_id
      and exists (select 1 from public.push_tokens t where t.user_id = p.id)
      and (m.mate_id is null  -- 알림 위치를 아직 안 정한 Mate
           or public.distance_km(m.lat, m.lng, j.lat, j.lng) > public.job_alert_near_km()
              and public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_far_km())
  loop
    perform public.notify(r.id, 'new_job', j.id, '/task/' || j.id,
      a || case when r.km is not null then jsonb_build_object('suburb', j.suburb || ' (' || round(r.km::numeric, 1) || ' km)') else '{}' end);
    n := n + 1;
  end loop;
  update public.jobs set alert_stage = 2, alert_sent_at = now() where id = j.id;
  return jsonb_build_object('stage', 2, 'sent', n);
end $$;
revoke execute on function public.job_alert_round(uuid) from public, anon, authenticated;
grant execute on function public.job_alert_round(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 서버 함수 호출용 비밀값 (Vault) + 확인 함수
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'job_alerts_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'job_alerts_secret');
  end if;
end $$;

create or replace function public.check_job_alerts_secret(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_secret <> '' and p_secret = (
    select decrypted_secret from vault.decrypted_secrets where name = 'job_alerts_secret'
  ), false);
$$;
revoke execute on function public.check_job_alerts_secret(text) from public, anon, authenticated;
grant execute on function public.check_job_alerts_secret(text) to service_role;

-- 서버 함수 부르기 (실패해도 의뢰 등록은 그대로)
create or replace function public.kick_job_alerts(p_job uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'job_alerts_secret';
  if v_url is null or v_secret is null then
    perform public.job_alert_round(p_job);  -- 설정이 덜 됐으면 좌표 없이 바로 (모든 Mate에게)
    return;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/job-alerts',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := case when p_job is null then '{}'::jsonb else jsonb_build_object('job_id', p_job) end,
    timeout_milliseconds := 30000
  );
end $$;
revoke execute on function public.kick_job_alerts(uuid) from public, anon, authenticated;

-- 예전 방식(등록 즉시 모든 Mate에게)을 새 방식으로 교체
create or replace function public.on_job_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.kick_job_alerts(new.id);
  return new;
exception when others then
  raise warning 'job alerts failed: %', sqlerrm;
  return new;
end $$;
drop trigger if exists jobs_notify_created on public.jobs;
create trigger jobs_notify_created after insert on public.jobs
  for each row execute function public.on_job_created();

-- 5분마다: 30분 지난 의뢰 넓혀 보내기, 놓친 의뢰 다시 처리
select cron.schedule('job-alerts', '*/5 * * * *', $$ select public.kick_job_alerts(null) $$);
