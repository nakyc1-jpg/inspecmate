-- 방별 체크리스트 리포트 (리포트 v2, 2026-12-11)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮습니다.
-- 기존 의뢰·리포트는 지우거나 바꾸지 않아요. 칸만 더합니다.
--
-- 1) 의뢰: 매물 유형, 침실·욕실·주차 개수, 의뢰인이 고른 "꼭 봐 줬으면 하는 것"
-- 2) 리포트: 체크리스트(답은 GOOD, DAMAGED, NOT_CHECKED 같은 코드로 저장) + 리포트 버전
--    예전 리포트는 version 1, checklist 없음 → 앱이 예전 모양으로 보여줍니다.

-- ---------------------------------------------------------------------------
-- 1) 의뢰 정보
-- ---------------------------------------------------------------------------
alter table public.jobs add column if not exists property_type text;
alter table public.jobs add column if not exists bedrooms smallint;
alter table public.jobs add column if not exists bathrooms smallint;
alter table public.jobs add column if not exists parking smallint;
alter table public.jobs add column if not exists priorities text[] not null default '{}';

do $$ begin
  alter table public.jobs add constraint jobs_property_type_chk
    check (property_type is null or property_type in ('apartment', 'unit', 'house', 'townhouse', 'studio', 'other'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.jobs add constraint jobs_rooms_chk check (
    (bedrooms is null or bedrooms between 0 and 20) and (bathrooms is null or bathrooms between 0 and 20)
    and (parking is null or parking between 0 and 20) and coalesce(array_length(priorities, 1), 0) <= 30);
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 2) 리포트 체크리스트
-- ---------------------------------------------------------------------------
alter table public.reports add column if not exists checklist jsonb;
alter table public.reports add column if not exists version smallint not null default 1;

-- 예전 7개 인자 버전을 지우고 체크리스트 인자(p_checklist, 없어도 됨)를 더한 버전으로 바꿉니다.
drop function if exists public.submit_report(uuid, jsonb, jsonb, jsonb, text, text, jsonb);
create or replace function public.submit_report(
  p_job uuid, p_scores jsonb, p_notes jsonb, p_photos jsonb, p_summary text, p_app_link text,
  p_video jsonb default null,      -- { "path": "<job_id>/<file>.mp4", "seconds": 95 }
  p_checklist jsonb default null   -- { "v": 2, "rooms": [...], "items": { "bathroom-1.mould": { "a": "FOUND", "sev": "check" } } ... }
) returns void
language plpgsql security definer set search_path = public as $$
declare v_path text := nullif(p_video->>'path', '');
begin
  if not exists (select 1 from public.jobs where id = p_job and mate_id = auth.uid() and status = 'checked_in') then
    raise exception 'cannot submit report';
  end if;
  -- 영상은 반드시 이 의뢰 폴더 안의 파일
  if v_path is not null and split_part(v_path, '/', 1) <> p_job::text then
    raise exception 'invalid video path';
  end if;
  if p_checklist is not null and (jsonb_typeof(p_checklist) <> 'object' or pg_column_size(p_checklist) > 200000) then
    raise exception 'invalid checklist';
  end if;
  insert into public.reports (job_id, mate_id, scores, notes, photos, summary, app_link, video_path, video_seconds, checklist, version)
  values (p_job, auth.uid(), p_scores, coalesce(p_notes, '{}'), coalesce(p_photos, '[]'), coalesce(p_summary, ''), coalesce(p_app_link, ''),
          v_path, case when v_path is null then null else least(greatest(coalesce((p_video->>'seconds')::numeric, 0), 0), 3600)::int end,
          p_checklist, case when p_checklist is null then 1 else coalesce((p_checklist->>'v')::smallint, 2) end);
  update public.jobs set status = 'reported' where id = p_job;
end $$;
revoke execute on function public.submit_report(uuid, jsonb, jsonb, jsonb, text, text, jsonb, jsonb) from anon, public;
grant execute on function public.submit_report(uuid, jsonb, jsonb, jsonb, text, text, jsonb, jsonb) to authenticated;
