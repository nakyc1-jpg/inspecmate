-- GPS 체크인: 매물 좌표와 체크인 위치를 저장하고, 체크인은 서버 함수(check-in)에서만 합니다.
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮습니다.

alter table public.jobs
  add column if not exists lat double precision,              -- 매물 좌표 (주소로 찾은 값)
  add column if not exists lng double precision,
  add column if not exists geo_precision text                 -- exact: 번지까지, approx: 도로 수준, none: 못 찾음
    check (geo_precision in ('exact', 'approx', 'none')),
  add column if not exists checkin_lat double precision,      -- Mate가 체크인한 기기 위치
  add column if not exists checkin_lng double precision,
  add column if not exists checkin_accuracy_m int,            -- 기기가 알려준 GPS 오차(m)
  add column if not exists checkin_distance_m int;            -- 매물까지 거리(m), 주소를 못 찾았으면 null

-- 새 의뢰를 만들 때 앱이 이 값들을 마음대로 넣지 못하게 비웁니다.
create or replace function public.jobs_geo_reset() returns trigger
language plpgsql set search_path = public as $$
begin
  new.lat := null;
  new.lng := null;
  new.geo_precision := null;
  new.checkin_lat := null;
  new.checkin_lng := null;
  new.checkin_accuracy_m := null;
  new.checkin_distance_m := null;
  return new;
end $$;
drop trigger if exists jobs_geo_reset on public.jobs;
create trigger jobs_geo_reset before insert on public.jobs
  for each row execute function public.jobs_geo_reset();

-- 예전 체크인(위치 확인 없음)은 앱에서 바로 부를 수 없게 지웁니다. 이제 check-in 서버 함수만 체크인합니다.
drop function if exists public.check_in(uuid, text);
