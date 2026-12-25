-- 인스펙션 대리 확인서 (2026-12-25 YC 요청)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 다른 SQL과 순서는 상관없어요 (Mate 노쇼 SQL보다 먼저 실행해도, 나중에 실행해도 돼요).
--
-- 1) 의뢰인이 의뢰를 등록할 때 이름을 적고 동의하면 "서명"으로 저장해요 (job_authorities 표).
-- 2) 선정된 Mate는 앱에서 영어 확인서(Inspection Authority)를 열어 중개인에게 보여 줘요.
-- 3) 서명은 의뢰인 본인과, 결제가 끝난 담당 Mate만 볼 수 있어요 (다른 Mate·지원자는 못 봐요).
-- 4) 의뢰인이 주소를 바꾸면 서명은 지워지고, 의뢰 화면에서 다시 서명해 달라고 안내해요.
--    날짜·시간을 바꾸면 서명은 그대로이고, 확인서에는 바뀐 날짜가 보여요.

create table if not exists public.job_authorities (
  job_id uuid primary key references public.jobs on delete cascade,
  requester_id uuid not null references public.profiles on delete cascade,
  signed_name text not null check (char_length(btrim(signed_name)) between 2 and 100),
  signed_address text not null,          -- 서명할 때의 주소 (주소, 동네)
  signed_at timestamptz not null default now(),
  wording_version text not null default '2026-12-25'  -- 확인서 문구 버전 (변호사 검토 뒤 바뀌면 올려요)
);
alter table public.job_authorities enable row level security;
revoke insert, update, delete on public.job_authorities from authenticated, anon;
grant select on public.job_authorities to authenticated;

drop policy if exists "authority visible to requester and booked mate" on public.job_authorities;
create policy "authority visible to requester and booked mate" on public.job_authorities for select to authenticated using (
  requester_id = auth.uid()
  or exists (select 1 from public.jobs j
             where j.id = job_id and j.mate_id = auth.uid() and j.paid
               and j.status in ('assigned', 'checked_in', 'reported', 'disputed'))
);

-- 서명은 이 함수로만: 의뢰인 본인, Mate 점검 전(open·assigned)
create or replace function public.sign_job_authority(p_job uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  select * into j from public.jobs where id = p_job and requester_id = auth.uid();
  if j.id is null then raise exception 'Job not found'; end if;
  if j.status not in ('open', 'assigned') then raise exception 'AUTHORITY_LOCKED: this request can no longer be signed'; end if;
  if char_length(v_name) not between 2 and 100 then raise exception 'AUTHORITY_NAME: please enter your full name'; end if;
  insert into public.job_authorities (job_id, requester_id, signed_name, signed_address, signed_at)
  values (j.id, auth.uid(), v_name, j.address || ', ' || j.suburb, now())
  on conflict (job_id) do update
    set signed_name = excluded.signed_name, signed_address = excluded.signed_address, signed_at = now(),
        wording_version = excluded.wording_version;
end $$;
revoke execute on function public.sign_job_authority from anon, public;
grant execute on function public.sign_job_authority to authenticated;

-- 주소가 바뀌면 서명을 지워요 (다른 집에 대한 허락이 되지 않도록)
create or replace function public.jobs_authority_address() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.address is distinct from old.address or new.suburb is distinct from old.suburb then
    delete from public.job_authorities where job_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists jobs_authority_address on public.jobs;
create trigger jobs_authority_address after update of address, suburb on public.jobs
  for each row execute function public.jobs_authority_address();

-- 앱이 바로 새로고침하도록 실시간 갱신에 추가 (이미 추가돼 있으면 건너뜀)
do $$ begin
  alter publication supabase_realtime add table public.job_authorities;
exception when duplicate_object then null; end $$;
