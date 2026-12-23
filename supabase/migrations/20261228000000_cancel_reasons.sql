-- 취소 이유 모으기 + 관리자 "취소 내역" (2026-12-23 YC)
-- supabase_booking_cancel.sql 다음에 실행해 주세요. 여러 번 실행해도 괜찮아요.
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 해 주세요.
--
-- * 의뢰인·Mate가 취소할 때 고른 이유(why)와 메모(note)를 cancel_feedback 표에 저장해요.
--   이 표는 관리자 화면에서만 보여요 (의뢰인·Mate끼리는 서로의 이유를 못 봐요).
-- * 결제 전(모집 중) 의뢰 취소도 이유를 받아요: cancel_job(p_job, p_why, p_note)
-- * 관리자 함수 admin_cancellations(p_days): 최근 취소 목록 + 환불 정보

-- 1) 결제 전 의뢰 취소도 "누가" 표시: client_open
alter table public.jobs drop constraint if exists jobs_cancel_reason_chk;
alter table public.jobs add constraint jobs_cancel_reason_chk
  check (cancel_reason is null or cancel_reason in ('client', 'client_late', 'mate', 'no_show', 'client_open'));

-- 2) 취소 이유 표 (의뢰 하나에 하나)
create table if not exists public.cancel_feedback (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  role text not null check (role in ('client', 'mate')),
  why text check (why is null or char_length(why) <= 40),
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now()
);
alter table public.cancel_feedback enable row level security;
-- 정책이 없으니 앱에서 직접 읽거나 쓸 수 없어요. 쓰기는 cancel_job / cancel-booking 함수, 읽기는 관리자 함수만.
revoke all on public.cancel_feedback from anon, authenticated;

-- 3) 결제 전 의뢰 취소 (이유 포함). 예전 앱이 p_job 하나만 보내도 그대로 돼요.
drop function if exists public.cancel_job(uuid);
create or replace function public.cancel_job(p_job uuid, p_why text default null, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_why text := case when p_why in ('found_home', 'not_interested', 'self', 'agent_changed', 'schedule', 'no_mate', 'mistake', 'other') then p_why end;
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 300), '');
begin
  update public.jobs set status = 'cancelled', cancel_reason = 'client_open', cancelled_at = now()
  where id = p_job and requester_id = auth.uid() and status = 'open' and not paid;
  if not found then raise exception 'job cannot be cancelled'; end if;
  insert into public.cancel_feedback (job_id, user_id, role, why, note)
  values (p_job, auth.uid(), 'client', v_why, v_note)
  on conflict (job_id) do update set why = excluded.why, note = excluded.note, created_at = now();
end $$;
revoke execute on function public.cancel_job(uuid, text, text) from anon, public;
grant execute on function public.cancel_job(uuid, text, text) to authenticated;

-- 4) 관리자: 취소 내역 (읽기만)
drop function if exists public.admin_cancellations(int);
create or replace function public.admin_cancellations(p_days int default 90)
returns table (
  id uuid, cancelled_at timestamptz, address text, suburb text, inspect_date date, inspect_time text,
  tier text, price_cents int, reason text, why text, note text,
  requester_name text, mate_name text, pay_status text, amount_cents int, payout_cents int
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select j.id, coalesce(j.cancelled_at, f.created_at, j.created_at), j.address, j.suburb, j.inspect_date, j.inspect_time::text,
           j.tier, j.price_cents, coalesce(j.cancel_reason, 'client_open'), f.why, f.note,
           coalesce(rp.full_name, ''), coalesce(mp.full_name, ''),
           p.status, p.amount_cents, p.payout_cents
    from public.jobs j
    left join public.cancel_feedback f on f.job_id = j.id
    left join public.profiles rp on rp.id = j.requester_id
    left join public.profiles mp on mp.id = j.mate_id
    left join lateral (
      select x.status, x.amount_cents, x.payout_cents from public.payments x
      where x.job_id = j.id order by x.created_at desc limit 1
    ) p on true
    where j.status = 'cancelled'
      and coalesce(j.cancelled_at, f.created_at, j.created_at) >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 90), 365)))
    order by 2 desc
    limit 500;
end $$;
revoke execute on function public.admin_cancellations(int) from anon, public;
grant execute on function public.admin_cancellations(int) to authenticated;

-- 확인: 아래가 "Success"면 끝
select 'cancel reasons ready' as result;
