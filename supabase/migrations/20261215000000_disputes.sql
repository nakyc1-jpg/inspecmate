-- 문제 제기(분쟁) 양식: 의뢰인이 카테고리를 고르고 내용을 적어 접수 → 관리자가 검토 후 Mate 지급 또는 환불
-- 실행: Supabase 대시보드 → SQL Editor → 이 파일 전체 붙여넣기 → Run (여러 번 실행해도 괜찮아요)
-- 먼저 supabase_chat_guard_v2.sql(관리자 is_admin)과 supabase_chat_push.sql(알림)이 실행돼 있어야 해요.

create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.jobs on delete cascade,
  requester_id uuid not null references public.profiles on delete cascade,
  mate_id uuid references public.profiles on delete set null,
  category text not null default 'other'
    check (category in ('inaccurate', 'photos', 'priorities', 'no_show', 'no_call', 'other')),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'released', 'refunded')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists disputes_status_idx on public.disputes (status, created_at desc);

alter table public.disputes enable row level security;
-- 의뢰인 본인과 담당 Mate만 읽을 수 있어요. 쓰기는 아래 함수(dispute_job)와 서버 함수만.
drop policy if exists "dispute parties read" on public.disputes;
create policy "dispute parties read" on public.disputes for select to authenticated
  using (requester_id = auth.uid() or mate_id = auth.uid());
grant select on public.disputes to authenticated;
grant all on public.disputes to service_role;

-- 예전 함수(dispute_job(uuid))를 카테고리·내용을 받는 새 함수로 바꿔요.
drop function if exists public.dispute_job(uuid);
create or replace function public.dispute_job(p_job uuid, p_category text default 'other', p_details text default '')
returns void
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  v_cat text := coalesce(nullif(p_category, ''), 'other');
  r record;
begin
  if v_cat not in ('inaccurate', 'photos', 'priorities', 'no_show', 'no_call', 'other') then
    raise exception 'unknown category';
  end if;
  update public.jobs set status = 'disputed'
   where id = p_job and requester_id = auth.uid() and status = 'reported'
   returning * into j;
  if j.id is null then raise exception 'cannot dispute'; end if;

  insert into public.disputes (job_id, requester_id, mate_id, category, details)
  values (j.id, j.requester_id, j.mate_id, v_cat, left(coalesce(p_details, ''), 4000))
  on conflict (job_id) do update
    set category = excluded.category, details = excluded.details, status = 'open',
        admin_note = '', created_at = now(), resolved_at = null;

  -- 관리자에게 알림 (Mate 알림은 기존 상태 변경 트리거가 보내요)
  begin
    for r in select id from public.profiles where is_admin loop
      insert into public.notifications (user_id, kind, job_id, title, body, url)
      values (r.id, 'dispute_admin', j.id, '새 문제 제기 / New dispute', j.address || ', ' || j.suburb, '/admin-disputes');
    end loop;
  exception when others then
    raise warning 'admin notify failed: %', sqlerrm;
  end;
end $$;
revoke execute on function public.dispute_job(uuid, text, text) from anon, public;
grant execute on function public.dispute_job(uuid, text, text) to authenticated;

-- 관리자용 목록 (is_admin 인 사람만). 체크인·리포트 요약도 같이 보여줘요.
drop function if exists public.admin_disputes(int);
create or replace function public.admin_disputes(p_limit int default 300)
returns table (
  id uuid, job_id uuid, created_at timestamptz, resolved_at timestamptz, status text, category text, details text, admin_note text,
  job_address text, tier text, price_cents int, inspect_date date, inspect_time text,
  requester_name text, requester_email text, mate_name text, mate_email text,
  payment_status text, coupon text, paid_cents int,
  checkin_at timestamptz, checkin_distance_m int, report_at timestamptz, report_summary text, photo_count int, has_video boolean
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select d.id, d.job_id, d.created_at, d.resolved_at, d.status, d.category, d.details, d.admin_note,
           coalesce(j.address || ', ' || j.suburb, ''), j.tier, j.price_cents, j.inspect_date, j.inspect_time::text,
           coalesce(rp.full_name, ''), coalesce(ru.email, '')::text,
           coalesce(mp.full_name, ''), coalesce(mu.email, '')::text,
           p.status, p.coupon, p.amount_cents,
           j.checkin_at, j.checkin_distance_m::int, rr.submitted_at, coalesce(rr.summary, ''),
           coalesce(jsonb_array_length(rr.photos), 0)::int, (rr.video_path is not null)
    from public.disputes d
    join public.jobs j on j.id = d.job_id
    left join public.profiles rp on rp.id = d.requester_id
    left join auth.users ru on ru.id = d.requester_id
    left join public.profiles mp on mp.id = d.mate_id
    left join auth.users mu on mu.id = d.mate_id
    left join lateral (
      select pp.status, pp.coupon, pp.amount_cents from public.payments pp
      where pp.job_id = d.job_id and pp.status <> 'expired' order by pp.created_at desc limit 1
    ) p on true
    left join public.reports rr on rr.job_id = d.job_id
    order by (d.status = 'open') desc, d.created_at desc
    limit greatest(1, least(coalesce(p_limit, 300), 1000));
end $$;
revoke execute on function public.admin_disputes from anon, public;
grant execute on function public.admin_disputes to authenticated;

-- 확인: 아래가 "Success"면 끝
select 'disputes ready' as result;
