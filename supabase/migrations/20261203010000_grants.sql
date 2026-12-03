-- 표 접근 권한 부여
-- 새 Supabase 프로젝트는 public 스키마의 새 표에 앱(anon/authenticated) 권한을 자동으로 주지 않습니다.
-- 실제로 무엇을 볼 수 있는지는 여전히 RLS 정책이 행 단위로 제한합니다.

grant usage on schema public to anon, authenticated, service_role;

-- 서버 함수(service role)는 모든 표를 읽고 씁니다.
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- 로그인한 사용자(앱)
grant select on public.tiers to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, mate_bio, mate_langs) on public.profiles to authenticated;
grant select on public.mate_payout_accounts to authenticated;
grant select, insert on public.jobs to authenticated;
grant select, insert, delete on public.applications to authenticated;
grant select on public.reports to authenticated;
grant select on public.reviews to authenticated;
grant select on public.payments to authenticated;
grant execute on function public.platform_fee_rate() to authenticated;
