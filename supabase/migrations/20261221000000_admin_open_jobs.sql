-- 관리자: 아직 Mate가 정해지지 않은 의뢰(매칭 대기) 보기
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 먼저 필요한 것: supabase_chat_guard_v2.sql(관리자 is_admin), supabase_job_alerts.sql(Mate 알림 위치)
--
-- 보여주는 것 (관리자만)
-- * 상태가 '모집 중(open)'인 의뢰: 지원자가 없거나, 지원자는 있는데 의뢰인이 아직 Mate를 안 고른 의뢰
-- * 점검 날짜가 이미 지난 open 의뢰도 최근 p_days일 것까지 보여줘요 (= 놓친 수요)
-- * 매물 10km 안에 알림 위치를 둔 Mate 수 (어디에 Mate가 부족한지 보기)
-- 이 함수는 읽기만 해요. 데이터를 바꾸지 않아요.

drop function if exists public.admin_open_jobs(int);
create or replace function public.admin_open_jobs(p_days int default 60)
returns table (
  id uuid, created_at timestamptz, address text, suburb text, inspect_date date, inspect_time text,
  tier text, price_cents int, rent int, applicants int, alert_stage int,
  mates_near int, has_geo boolean, pref_lang text, requester_id uuid, requester_name text, past boolean
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Australia/Brisbane')::date;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select j.id, j.created_at, j.address, j.suburb, j.inspect_date, j.inspect_time::text,
           j.tier, j.price_cents, j.rent,
           (select count(*) from public.applications a where a.job_id = j.id)::int,
           coalesce(j.alert_stage, 0),
           case when j.lat is not null and j.lng is not null and coalesce(j.geo_precision, '') <> 'none' then
             (select count(*) from public.mate_areas m
               join public.profiles mp on mp.id = m.mate_id and mp.is_mate and not coalesce(mp.suspended, false)
               where m.mate_id <> j.requester_id
                 and public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_far_km())::int
           end,
           (j.lat is not null and j.lng is not null and coalesce(j.geo_precision, '') <> 'none'),
           j.pref_lang,
           j.requester_id, coalesce(rp.full_name, ''),
           (j.inspect_date < v_today)
    from public.jobs j
    left join public.profiles rp on rp.id = j.requester_id
    where j.status = 'open'
      and j.mate_id is null
      and j.inspect_date >= v_today - greatest(0, least(coalesce(p_days, 60), 365))
    order by (j.inspect_date < v_today), j.inspect_date, j.inspect_time
    limit 500;
end $$;
revoke execute on function public.admin_open_jobs from anon, public;
grant execute on function public.admin_open_jobs to authenticated;

-- 확인: 아래가 "Success"면 끝
select 'admin open jobs ready' as result;
