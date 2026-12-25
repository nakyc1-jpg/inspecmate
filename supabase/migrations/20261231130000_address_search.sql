-- 주소 자동완성 하루 한도 (Google 요금이 튀지 않게). 서버 함수 address-search만 써요.
-- 여러 번 실행해도 안전해요.
create table if not exists public.address_lookups (
  day date not null default ((now() at time zone 'Australia/Brisbane')::date),
  user_id uuid not null,
  n int not null default 0,
  primary key (day, user_id)
);
alter table public.address_lookups enable row level security; -- 정책 없음 = 앱에서는 못 읽고 못 써요

-- 한 번 검색할 때마다 +1. 한 사람 또는 전체 하루 한도를 넘으면 false.
create or replace function public.bump_address_lookup(p_user uuid, p_user_max int, p_total_max int) returns boolean
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Australia/Brisbane')::date; mine int; total int;
begin
  perform pg_advisory_xact_lock(hashtext('address_lookups'));
  select coalesce(sum(n), 0) into total from public.address_lookups where day = d;
  select coalesce(n, 0) into mine from public.address_lookups where day = d and user_id = p_user;
  if total >= p_total_max or coalesce(mine, 0) >= p_user_max then return false; end if;
  insert into public.address_lookups (day, user_id, n) values (d, p_user, 1)
    on conflict (day, user_id) do update set n = public.address_lookups.n + 1;
  delete from public.address_lookups where day < d - 30; -- 오래된 기록 정리
  return true;
end $$;

revoke all on function public.bump_address_lookup(uuid, int, int) from public, anon, authenticated;
grant execute on function public.bump_address_lookup(uuid, int, int) to service_role;
