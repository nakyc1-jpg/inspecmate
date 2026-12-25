-- 인스펙션 대리 확인서 문구 2판 (2026-12-26)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 먼저 필요한 것: supabase_inspection_authority.sql
-- 앞으로 서명하는 확인서는 새 문구(2026-12-26)로 저장돼요. 이미 서명한 확인서는 서명할 때의 문구(2026-12-25) 그대로 보여요.
alter table public.job_authorities alter column wording_version set default '2026-12-26';
