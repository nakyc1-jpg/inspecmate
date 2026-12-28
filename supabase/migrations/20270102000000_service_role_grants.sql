-- 서버 함수(service_role) 권한 보충 (2026-12-28)
-- 이 프로젝트는 새 표에 권한이 자동으로 붙지 않아요(20261203010000_grants.sql 참고).
-- 그래서 그 뒤에 만든 표(agent_refusals, cancel_feedback, mate_strikes, job_authorities, address_lookups)를
-- 서버 함수가 읽고 쓰지 못했어요. 예: 중개인 거부 승인 때 "Refusal not found", 취소 이유 저장 실패.
-- 여러 번 실행해도 안전해요.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- 앞으로 SQL Editor에서 만드는 표·함수에도 service_role 권한이 자동으로 붙게 해요
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
