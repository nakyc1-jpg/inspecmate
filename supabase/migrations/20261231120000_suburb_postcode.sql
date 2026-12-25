-- 의뢰 Suburb를 목록에서 고르면 우편번호(postcode)도 같이 저장해요.
-- - jobs.postcode: 4자리 숫자 (예전 의뢰는 비어 있어요)
-- - Suburb 글자가 바뀌었는데 우편번호는 그대로면 우편번호를 지워요 (틀린 짝이 남지 않게)
-- - set_job_postcode: 의뢰인이 수정 화면에서 Suburb를 바꿀 때 앱이 부르는 함수
-- 여러 번 실행해도 안전해요.

alter table public.jobs add column if not exists postcode text;

do $$ begin
  alter table public.jobs add constraint jobs_postcode_format check (postcode is null or postcode ~ '^\d{4}$');
exception when duplicate_object then null; end $$;

create or replace function public.jobs_postcode_guard() returns trigger
language plpgsql as $$
begin
  if new.suburb is distinct from old.suburb and new.postcode is not distinct from old.postcode then
    new.postcode := null;
  end if;
  return new;
end $$;

drop trigger if exists jobs_postcode_guard on public.jobs;
create trigger jobs_postcode_guard before update of suburb on public.jobs
  for each row execute function public.jobs_postcode_guard();

create or replace function public.set_job_postcode(p_job uuid, p_postcode text) returns void
language plpgsql security definer set search_path = public as $$
declare j public.jobs;
begin
  if p_postcode is not null and p_postcode !~ '^\d{4}$' then
    raise exception 'BAD_POSTCODE: postcode must be 4 digits';
  end if;
  select * into j from public.jobs where id = p_job and requester_id = auth.uid() for update;
  if not found then raise exception 'NOT_FOUND: request not found'; end if;
  if j.status <> 'open' or coalesce(j.paid, false) then
    raise exception 'EDIT_LOCKED: suburb can no longer be changed';
  end if;
  if j.postcode is distinct from p_postcode then
    -- 우편번호가 바뀌면 위치를 다시 찾도록 좌표를 비워요
    update public.jobs set postcode = p_postcode, lat = null, lng = null, geo_precision = null where id = p_job;
  end if;
end $$;

revoke all on function public.set_job_postcode(uuid, text) from public, anon;
grant execute on function public.set_job_postcode(uuid, text) to authenticated;
