-- 문제 제기 2단계: 관리자 "보완 요청" → Mate가 사진·메모 보완 제출, 25%/50% 부분 환불
-- 실행: Supabase 대시보드 → SQL Editor → 이 파일 전체 붙여넣기 → Run (여러 번 실행해도 괜찮아요)
-- 먼저 supabase_disputes.sql 이 실행돼 있어야 해요.

alter table public.disputes drop constraint if exists disputes_status_check;
alter table public.disputes add constraint disputes_status_check
  check (status in ('open', 'fix_requested', 'fix_submitted', 'released', 'partial', 'refunded'));
alter table public.disputes add column if not exists fix_request text not null default '';     -- 관리자가 Mate에게 보낸 보완 요청
alter table public.disputes add column if not exists fix_due_at timestamptz;                   -- 보완 기한
alter table public.disputes add column if not exists fix_note text not null default '';        -- Mate가 보완하며 쓴 메모
alter table public.disputes add column if not exists fix_photos jsonb not null default '[]';   -- [{path}] (report-photos 버킷)
alter table public.disputes add column if not exists fix_submitted_at timestamptz;
alter table public.disputes add column if not exists refund_pct int;                           -- 25 / 50 / 100
alter table public.disputes add column if not exists refund_cents int;                         -- 실제 환불 금액

-- 의뢰인이 다시 문제 제기를 하면 보완·환불 기록도 초기화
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
        admin_note = '', created_at = now(), resolved_at = null,
        fix_request = '', fix_due_at = null, fix_note = '', fix_photos = '[]', fix_submitted_at = null,
        refund_pct = null, refund_cents = null;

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

-- 알림 한 줄 (받는 사람 언어로)
create or replace function public.dispute_notify(p_user uuid, p_kind text, p_job uuid, p_url text,
  p_title_ko text, p_body_ko text, p_title_en text, p_body_en text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_lang text;
begin
  if p_user is null then return; end if;
  select lang into v_lang from public.profiles where id = p_user;
  insert into public.notifications (user_id, kind, job_id, title, body, url)
  values (p_user, p_kind, p_job,
          case when v_lang = 'ko' then p_title_ko else p_title_en end,
          case when v_lang = 'ko' then p_body_ko else p_body_en end,
          p_url);
exception when others then
  raise warning 'dispute notify failed: %', sqlerrm;
end $$;
revoke execute on function public.dispute_notify from anon, authenticated, public;

-- 관리자: Mate에게 보완 요청 (기본 48시간)
create or replace function public.admin_request_fix(p_job uuid, p_message text, p_hours int default 48)
returns void
language plpgsql security definer set search_path = public as $$
declare d public.disputes; j public.jobs; v_due timestamptz;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  select * into j from public.jobs where id = p_job;
  if j.id is null or j.status <> 'disputed' then raise exception 'This dispute is already resolved'; end if;
  v_due := now() + make_interval(hours => greatest(1, least(coalesce(p_hours, 48), 168)));
  update public.disputes
     set status = 'fix_requested', fix_request = left(coalesce(p_message, ''), 2000), fix_due_at = v_due
   where job_id = p_job and status in ('open', 'fix_requested', 'fix_submitted')
   returning * into d;
  if d.id is null then raise exception 'This dispute is already resolved'; end if;

  perform public.dispute_notify(j.mate_id, 'dispute_fix', j.id, '/task/' || j.id,
    '리포트 보완 요청', format('%s 리포트에 빠진 내용을 %s까지 보완해 주세요.', j.address, to_char(v_due at time zone 'Australia/Brisbane', 'MM/DD HH24:MI')),
    'Please update your report', format('Add what is missing to the %s report by %s.', j.address, to_char(v_due at time zone 'Australia/Brisbane', 'DD/MM HH24:MI')));
  perform public.dispute_notify(j.requester_id, 'dispute_fix', j.id, '/job/' || j.id,
    'Mate에게 보완을 요청했어요', format('%s 리포트의 빠진 내용을 Mate가 보완할 거예요.', j.address),
    'We asked the Mate to fix the report', format('Your Mate will add what is missing to the %s report.', j.address));
end $$;
revoke execute on function public.admin_request_fix from anon, public;
grant execute on function public.admin_request_fix to authenticated;

-- Mate: 보완 제출 (메모 + 사진 경로 목록)
create or replace function public.submit_dispute_fix(p_job uuid, p_note text, p_photos jsonb default '[]')
returns void
language plpgsql security definer set search_path = public as $$
declare j public.jobs; d public.disputes; r record;
begin
  select * into j from public.jobs where id = p_job and mate_id = auth.uid() and status = 'disputed';
  if j.id is null then raise exception 'cannot submit fix'; end if;
  if length(trim(coalesce(p_note, ''))) = 0 and jsonb_array_length(coalesce(p_photos, '[]')) = 0 then
    raise exception 'Add a note or photos';
  end if;
  update public.disputes
     set status = 'fix_submitted', fix_note = left(coalesce(p_note, ''), 4000),
         fix_photos = coalesce(fix_photos, '[]') || coalesce(p_photos, '[]'), fix_submitted_at = now()
   where job_id = p_job and status in ('fix_requested', 'fix_submitted')
   returning * into d;
  if d.id is null then raise exception 'No fix was requested'; end if;

  perform public.dispute_notify(j.requester_id, 'dispute_fixed', j.id, '/job/' || j.id,
    'Mate가 리포트를 보완했어요', format('%s 보완 내용을 확인해 보세요. 운영팀이 다시 검토해요.', j.address),
    'Your Mate updated the report', format('See what was added for %s. Our team will review it again.', j.address));
  for r in select id from public.profiles where is_admin loop
    perform public.dispute_notify(r.id, 'dispute_admin', j.id, '/admin-disputes',
      '보완 제출됨', j.address || ', ' || j.suburb, 'Fix submitted', j.address || ', ' || j.suburb);
  end loop;
end $$;
revoke execute on function public.submit_dispute_fix from anon, public;
grant execute on function public.submit_dispute_fix to authenticated;

-- 보완 사진 올리기: 보완 요청을 받은 담당 Mate만, 경로 <job_id>/fix-...
drop policy if exists "assigned mate uploads dispute fix photos" on storage.objects;
create policy "assigned mate uploads dispute fix photos" on storage.objects for insert to authenticated with check (
  bucket_id = 'report-photos'
  and exists (select 1 from public.jobs j join public.disputes d on d.job_id = j.id
              where j.id::text = (storage.foldername(name))[1] and j.mate_id = auth.uid()
                and j.status = 'disputed' and d.status in ('fix_requested', 'fix_submitted'))
);

-- 관리자는 리포트·보완 사진을 볼 수 있어요 (문제 제기 검토용)
drop policy if exists "admins view report photos" on storage.objects;
create policy "admins view report photos" on storage.objects for select to authenticated using (
  bucket_id = 'report-photos' and public.is_admin()
);

-- 관리자 목록 (보완·환불 정보 포함)
drop function if exists public.admin_disputes(int);
create or replace function public.admin_disputes(p_limit int default 300)
returns table (
  id uuid, job_id uuid, created_at timestamptz, resolved_at timestamptz, status text, category text, details text, admin_note text,
  job_address text, tier text, price_cents int, inspect_date date, inspect_time text,
  requester_name text, requester_email text, mate_name text, mate_email text,
  payment_status text, coupon text, paid_cents int,
  checkin_at timestamptz, checkin_distance_m int, report_at timestamptz, report_summary text, photo_count int, has_video boolean,
  fix_request text, fix_due_at timestamptz, fix_note text, fix_photos jsonb, fix_submitted_at timestamptz,
  refund_pct int, refund_cents int, payout_cents int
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
           coalesce(jsonb_array_length(rr.photos), 0)::int, (rr.video_path is not null),
           d.fix_request, d.fix_due_at, d.fix_note, d.fix_photos, d.fix_submitted_at,
           d.refund_pct, d.refund_cents, p.payout_cents
    from public.disputes d
    join public.jobs j on j.id = d.job_id
    left join public.profiles rp on rp.id = d.requester_id
    left join auth.users ru on ru.id = d.requester_id
    left join public.profiles mp on mp.id = d.mate_id
    left join auth.users mu on mu.id = d.mate_id
    left join lateral (
      select pp.status, pp.coupon, pp.amount_cents, pp.payout_cents from public.payments pp
      where pp.job_id = d.job_id and pp.status <> 'expired' order by pp.created_at desc limit 1
    ) p on true
    left join public.reports rr on rr.job_id = d.job_id
    order by (d.status in ('open', 'fix_requested', 'fix_submitted')) desc, d.created_at desc
    limit greatest(1, least(coalesce(p_limit, 300), 1000));
end $$;
revoke execute on function public.admin_disputes from anon, public;
grant execute on function public.admin_disputes to authenticated;

select 'disputes v2 ready' as result;
