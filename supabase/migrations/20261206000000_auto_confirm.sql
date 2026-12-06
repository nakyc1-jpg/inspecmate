-- 48시간 자동 확정
-- 리포트 제출 후 48시간 동안 의뢰인이 확인하지 않으면 auto-confirm 서버 함수가
-- 의뢰를 완료 처리하고 Mate에게 지급합니다. 이 SQL은 그 함수를 1시간마다 부르도록 예약합니다.
-- 여러 번 실행해도 안전합니다.
--
-- ⚠️ 실행 전에 아래 'https://YOUR-PROJECT-REF.supabase.co' 를 내 Supabase 프로젝트 주소로 바꾸세요.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- 서버 함수 주소와, 이 예약 작업만 아는 비밀값을 Vault(암호화 저장소)에 저장
do $$
declare
  v_url text := 'https://YOUR-PROJECT-REF.supabase.co';  -- ← 내 Project URL로 바꾸기
  v_id uuid;
begin
  if v_url like '%YOUR-PROJECT-REF%' then
    raise exception 'v_url을 내 Supabase Project URL로 바꾼 뒤 다시 Run 하세요';
  end if;
  select id into v_id from vault.secrets where name = 'project_url';
  if v_id is null then
    perform vault.create_secret(v_url, 'project_url');
  else
    perform vault.update_secret(v_id, v_url);  -- 다시 실행하면 주소를 새 값으로 바꿈
  end if;
  if not exists (select 1 from vault.secrets where name = 'auto_confirm_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'auto_confirm_secret');
  end if;
end $$;

-- auto-confirm 함수가 요청의 비밀값을 확인할 때 사용 (서버 전용, 앱 사용자는 호출 불가)
create or replace function public.check_auto_confirm_secret(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_secret <> '' and p_secret = (
    select decrypted_secret from vault.decrypted_secrets where name = 'auto_confirm_secret'
  ), false);
$$;
revoke execute on function public.check_auto_confirm_secret(text) from public, anon, authenticated;
grant execute on function public.check_auto_confirm_secret(text) to service_role;

-- 매시 7분에 실행 (같은 이름이면 덮어씀)
select cron.schedule(
  'auto-confirm-reports',
  '7 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/auto-confirm',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'auto_confirm_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);
